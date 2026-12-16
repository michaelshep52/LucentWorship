import Foundation
import AppKit
import AVKit
import AVFoundation
import CoreVideo
import CoreMedia
import UniformTypeIdentifiers
import Darwin

func emit(_ value: [String: Any]) { if let data = try? JSONSerialization.data(withJSONObject: value), let line = String(data: data, encoding: .utf8) { print(line); fflush(stdout) } }
final class Discovery: NSObject, NetServiceBrowserDelegate, NetServiceDelegate {
 let browser = NetServiceBrowser()
 var services: [String:NetService] = [:]
 func start() { browser.delegate = self; browser.searchForServices(ofType:"_googlecast._tcp.", inDomain:"local.") }
 func netServiceBrowser(_ browser: NetServiceBrowser, didFind service: NetService, moreComing: Bool) { services[service.name] = service; service.delegate = self; service.resolve(withTimeout:8) }
 func netServiceBrowser(_ browser: NetServiceBrowser, didRemove service: NetService, moreComing: Bool) { services.removeValue(forKey:service.name);emit(["type":"removed","service":service.name]) }
 func netServiceBrowser(_ browser: NetServiceBrowser, didNotSearch errorDict: [String:NSNumber]) { emit(["type":"error","message":"Local receiver discovery could not start. Check Lucent’s Local Network permission."]) }
 func netServiceDidResolveAddress(_ sender: NetService) {
  let txt = sender.txtRecordData().map { NetService.dictionary(fromTXTRecord:$0) } ?? [:]
  func text(_ key:String)->String { txt[key].flatMap { String(data:$0,encoding:.utf8) } ?? "" }
  var addresses:[String] = []
  for data in sender.addresses ?? [] { data.withUnsafeBytes { raw in
   guard let address=raw.baseAddress?.assumingMemoryBound(to:sockaddr.self),address.pointee.sa_family == sa_family_t(AF_INET) else { return }
   var host=[CChar](repeating:0,count:Int(NI_MAXHOST))
   if getnameinfo(address,socklen_t(data.count),&host,socklen_t(host.count),nil,0,NI_NUMERICHOST)==0 { addresses.append(String(cString:host)) }
  } }
  emit(["type":"receiver","service":sender.name,"id":text("id"),"name":text("fn").isEmpty ? sender.name:text("fn"),"model":text("md"),"addresses":addresses,"port":sender.port])
 }
}
final class SegmentWriter: NSObject, AVAssetWriterDelegate, @unchecked Sendable {
 let folder:URL
 let lock=NSLock()
 var segments:[(Int,Double)] = []
 var sequence=0
 var failure:[String:Any] = [:]
 init(_ folder:URL) { self.folder=folder }
 // Diagnostics carry only error domains, codes and capacity: never paths,
 // capability URLs or stream content.
 func detail(_ error:Error,_ stage:String,_ attempt:Int)->[String:Any] {
  let reason=error as NSError
  var value:[String:Any]=["stage":stage,"attempt":attempt,"domain":String(reason.domain.prefix(64)),"code":reason.code,"folderExists":FileManager.default.fileExists(atPath:folder.path),"sequence":sequence]
  if let underlying=reason.userInfo[NSUnderlyingErrorKey] as? NSError { value["underlyingDomain"]=String(underlying.domain.prefix(64));value["underlyingCode"]=underlying.code }
  let volume=(try? folder.resourceValues(forKeys:[.volumeAvailableCapacityKey]))?.volumeAvailableCapacity ?? (try? URL(fileURLWithPath:NSTemporaryDirectory()).resourceValues(forKeys:[.volumeAvailableCapacityKey]))?.volumeAvailableCapacity
  if let volume { value["freeBytes"]=volume }
  return value
 }
 // A transient write failure gets two short retries with the same bytes, so a
 // recovered stream has no gap. A third failure still stops the outputs.
 func store(_ data:Data,_ name:String,_ stage:String)throws {
  var attempt=0
  while true {
   do { try data.write(to:folder.appendingPathComponent(name),options:.atomic);if attempt>0 { emit(["type":"write-recovered","stage":stage,"attempt":attempt]) };return }
   catch {
    attempt+=1;var info=detail(error,stage,attempt)
    if attempt>=3 { failure=info;throw error }
    info["type"]="write-retry";emit(info);Thread.sleep(forTimeInterval:attempt==1 ? 0.05:0.25)
   }
  }
 }
 func assetWriter(_ writer:AVAssetWriter,didOutputSegmentData data:Data,segmentType:AVAssetSegmentType,segmentReport:AVAssetSegmentReport?) {
  lock.lock();defer { lock.unlock() }
  do {
   if segmentType == .initialization { try store(data,"init.mp4","init");return }
   let duration=segmentReport?.trackReports.first?.duration.seconds ?? 0.5
   let safeDuration=duration.isFinite && duration>0 ? duration:0.5
   let number=sequence;sequence+=1
   try store(data,"segment-\(number).m4s","segment")
   segments.append((number,safeDuration))
   if segments.count>16 { let old=segments.removeFirst();try? FileManager.default.removeItem(at:folder.appendingPathComponent("segment-\(old.0).m4s")) }
   // Half-second segments and a start point 1.5 s from the live edge keep a cue
   // change close to the operator; a player that cannot hold that falls back
   // to its own buffering.
   let target=Int(ceil(segments.map{$0.1}.max() ?? 2))
   var playlist="#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:\(max(1,target))\n#EXT-X-MEDIA-SEQUENCE:\(segments.first?.0 ?? 0)\n#EXT-X-INDEPENDENT-SEGMENTS\n#EXT-X-START:TIME-OFFSET=-1.5\n#EXT-X-MAP:URI=\"init.mp4\"\n"
   for (index,length) in segments { playlist += String(format:"#EXTINF:%.6f,\nsegment-%d.m4s\n",length,index) }
   try store(Data(playlist.utf8),"live.m3u8","playlist")
   emit(["type":"segment","number":number,"duration":safeDuration])
  } catch { emit(["type":"error","message":"The local cast stream could not be written.","detail":failure]) }
 }
}
func readExact(_ count:Int)->Data? { var result=Data();while result.count<count { guard let data=try? FileHandle.standardInput.read(upToCount:count-result.count),!data.isEmpty else { return nil };result.append(data) };return result }
func encode(_ folder:String)throws {
 let width=1280,height=720,fps=10
 let url=URL(fileURLWithPath:folder,isDirectory:true);try FileManager.default.createDirectory(at:url,withIntermediateDirectories:true)
 let delegate=SegmentWriter(url),writer=AVAssetWriter(contentType:.mpeg4Movie)
 writer.outputFileTypeProfile = .mpeg4AppleHLS;writer.preferredOutputSegmentInterval=CMTime(value:1,timescale:2);writer.initialSegmentStartTime = .zero;writer.delegate=delegate
 let settings:[String:Any]=[AVVideoCodecKey:AVVideoCodecType.h264,AVVideoWidthKey:width,AVVideoHeightKey:height,AVVideoCompressionPropertiesKey:[AVVideoAverageBitRateKey:2_000_000,AVVideoExpectedSourceFrameRateKey:fps,AVVideoMaxKeyFrameIntervalKey:fps/2,AVVideoAllowFrameReorderingKey:false,AVVideoProfileLevelKey:AVVideoProfileLevelH264MainAutoLevel]]
 let input=AVAssetWriterInput(mediaType:.video,outputSettings:settings);input.expectsMediaDataInRealTime=true
 let attributes:[String:Any]=[kCVPixelBufferPixelFormatTypeKey as String:kCVPixelFormatType_32BGRA,kCVPixelBufferWidthKey as String:width,kCVPixelBufferHeightKey as String:height,kCVPixelBufferIOSurfacePropertiesKey as String:[:]]
 let adaptor=AVAssetWriterInputPixelBufferAdaptor(assetWriterInput:input,sourcePixelBufferAttributes:attributes)
 guard writer.canAdd(input) else { throw NSError(domain:"LucentCast",code:1) };writer.add(input)
 guard writer.startWriting() else { throw writer.error ?? NSError(domain:"LucentCast",code:2) };writer.startSession(atSourceTime:.zero)
 emit(["type":"ready","width":width,"height":height,"fps":fps])
 while let stamp=readExact(8),let bytes=readExact(width*height*4) {
  let milliseconds=stamp.reduce(UInt64(0)){($0<<8)|UInt64($1)}
  if !input.isReadyForMoreMediaData { continue }
  autoreleasepool {
   var image:CVPixelBuffer?;guard CVPixelBufferCreate(kCFAllocatorDefault,width,height,kCVPixelFormatType_32BGRA,attributes as CFDictionary,&image)==kCVReturnSuccess,let image else { return }
   CVPixelBufferLockBaseAddress(image,[]);let stride=CVPixelBufferGetBytesPerRow(image)
   if let destination=CVPixelBufferGetBaseAddress(image) { bytes.withUnsafeBytes { source in if let pointer=source.baseAddress { for row in 0..<height { memcpy(destination.advanced(by:row*stride),pointer.advanced(by:row*width*4),width*4) } } } }
   CVPixelBufferUnlockBaseAddress(image,[])
   if !adaptor.append(image,withPresentationTime:CMTime(value:Int64(milliseconds),timescale:1000)) { let reason=writer.error as NSError?;emit(["type":"error","message":"The local video encoder stopped.","detail":["stage":"append","attempt":1,"domain":String((reason?.domain ?? "none").prefix(64)),"code":reason?.code ?? 0,"writerStatus":writer.status.rawValue]]) }
  }
 }
 input.markAsFinished();let done=DispatchSemaphore(value:0);writer.finishWriting { done.signal() };_ = done.wait(timeout:.now()+5)
 withExtendedLifetime(delegate) {}
}
final class LucentPanel:NSView { override var isOpaque:Bool { true };override func draw(_ dirtyRect:NSRect){NSColor.windowBackgroundColor.setFill();bounds.fill();super.draw(dirtyRect)} }
// One helper process owns exactly one AVPlayer and route picker. Never place
// the independent destinations back into a shared player/routing process.
final class RouteWindow: NSObject, NSApplicationDelegate, NSWindowDelegate, AVRoutePickerViewDelegate, @unchecked Sendable {
 let configuration:String
 let snapshot:Bool
 var window:NSWindow?
 var player:AVPlayer?
 var playerView:AVPlayerView?
 var statusLabel:NSTextField?
 var lastHeartbeat=Date()
 var display=0,count=0
 var wasExternal=false
 // Evidence for the operator's diagnostics only; none of it changes whether a
 // route counts as connected.
 var externalObservation:NSKeyValueObservation?
 var externalChanges=0,pickerOpened=0,pickerClosed=0
 // Receivers keep their own buffer, so two TVs on one stream can sit seconds
 // apart. Each player is pulled back to the same short distance from the live
 // edge when it has drifted, at most once every 15 s.
 let liveTarget=2.0,liveSlack=2.0
 var lastCatchUp=Date.distantPast,catchUps=0,playingSince:Date?
 func behindLive(_ player:AVPlayer)->Double?{
  guard let range=player.currentItem?.seekableTimeRanges.last?.timeRangeValue else{return nil}
  let edge=CMTimeRangeGetEnd(range).seconds,time=player.currentTime().seconds
  guard edge.isFinite,time.isFinite,edge>0 else{return nil}
  return edge-time
 }
 func holdNearLive(_ player:AVPlayer,_ active:Bool){
  guard active,player.timeControlStatus == .playing else{playingSince=nil;return}
  if playingSince==nil{playingSince=Date()}
  guard let since=playingSince,Date().timeIntervalSince(since)>4,Date().timeIntervalSince(lastCatchUp)>15,let behind=behindLive(player),behind>liveTarget+liveSlack,behind<120,let range=player.currentItem?.seekableTimeRanges.last?.timeRangeValue else{return}
  let target=CMTimeSubtract(CMTimeRangeGetEnd(range),CMTime(seconds:liveTarget,preferredTimescale:1000))
  guard CMTimeCompare(target,range.start)>0 else{return}
  lastCatchUp=Date();catchUps+=1
  player.seek(to:target,toleranceBefore:CMTime(value:1,timescale:2),toleranceAfter:CMTime(value:1,timescale:2))
 }
 func routePickerViewWillBeginPresentingRoutes(_ routePickerView:AVRoutePickerView){pickerOpened+=1}
 func routePickerViewDidEndPresentingRoutes(_ routePickerView:AVRoutePickerView){pickerClosed+=1}
 func evidence(_ player:AVPlayer)->[String:Any]{
  let item=player.currentItem,access=item?.accessLog()?.events.last,errors=item?.errorLog()?.events
  let reason=player.reasonForWaitingToPlay
  var value:[String:Any]=["rate":Double(player.rate),"timeControl":player.timeControlStatus.rawValue,"itemStatus":item?.status.rawValue ?? -1,"likelyToKeepUp":item?.isPlaybackLikelyToKeepUp ?? false,"externalAllowed":player.allowsExternalPlayback,"externalChanges":externalChanges,"pickerOpened":pickerOpened,"pickerClosed":pickerClosed,"screens":NSScreen.screens.count,"mediaRequests":access?.numberOfMediaRequests ?? -1,"stalls":access?.numberOfStalls ?? -1,"errorEvents":errors?.count ?? 0,"lastErrorCode":errors?.last?.errorStatusCode ?? 0,"catchUps":catchUps]
  if let behind=behindLive(player){value["behindLive"]=(behind*100).rounded()/100}
  value["waitingReason"]=reason == nil ? "none":reason == .toMinimizeStalls ? "minimizeStalls":reason == .evaluatingBufferingRate ? "evaluatingBuffer":reason == .noItemToPlay ? "noItem":"other"
  return value
 }
 init(_ configuration:String,snapshot:Bool=false){self.configuration=configuration;self.snapshot=snapshot}
 func report(_ type:String,_ fields:[String:Any]=[:]){var value=fields;value["type"]=type;value["protocol"]=2;value["display"]=display;value["pid"]=ProcessInfo.processInfo.processIdentifier;emit(value)}
 func applicationDidFinishLaunching(_ notification:Notification){
  do{
   let handle=try FileHandle(forReadingFrom:URL(fileURLWithPath:configuration));let data=try handle.read(upToCount:16385) ?? Data();try? handle.close()
   guard data.count<=16384,let config=try JSONSerialization.jsonObject(with:data) as? [String:Any],let selected=config["display"] as? Int,let total=config["count"] as? Int,(1...3).contains(total),(1...total).contains(selected),let streams=config["outputs"] as? [[String:String]],streams.count==1,let address=streams[0]["url"],let url=URL(string:address),url.scheme=="http",url.user==nil,url.password==nil,url.query==nil,url.fragment==nil,let port=url.port,port>0,port<65536,url.path.range(of:"^/cast/[a-f0-9]{64}/live\\.m3u8$",options:.regularExpression) != nil,let host=url.host else {throw NSError(domain:"LucentRoutes",code:1)}
   let parts=host.split(separator:".",omittingEmptySubsequences:false),ip=parts.compactMap{Int($0)};guard parts.count==4,ip.count==4,ip.enumerated().allSatisfy({index,value in value>=0 && value<=255 && String(value)==String(parts[index])}),ip[0]==10 || ip[0]==127 || ip[0]==192 && ip[1]==168 || ip[0]==172 && ip[1]>=16 && ip[1]<=31 else {throw NSError(domain:"LucentRoutes",code:2)}
   display=selected;count=total
   let root=NSStackView();root.orientation = .vertical;root.alignment = .leading;root.spacing=18;root.translatesAutoresizingMaskIntoConstraints=false
   func text(_ value:String,_ size:CGFloat,_ bold:Bool=false)->NSTextField{let label=NSTextField(wrappingLabelWithString:value);label.font=bold ? .boldSystemFont(ofSize:size):.systemFont(ofSize:size);label.preferredMaxLayoutWidth=584;label.widthAnchor.constraint(lessThanOrEqualToConstant:584).isActive=true;if !bold {label.textColor = .secondaryLabelColor};return label}
   root.addArrangedSubview(text("LUCENT · AIRPLAY · DISPLAY \(display) OF \(count)",11,true))
   root.addArrangedSubview(text("Display \(display) · \(display==3 ? "Lyrics + chords":"Matching lyrics")",24,true))
   root.addArrangedSubview(text("Choose this display’s receiver. Each display keeps its own player; choosing another receiver here leaves the other outputs alone.",14))
   let item=AVPlayerItem(url:url);item.configuredTimeOffsetFromLive=CMTime(value:3,timescale:2);item.automaticallyPreservesTimeOffsetFromLive=true;item.preferredForwardBufferDuration=1
   let player=AVPlayer(playerItem:item);player.allowsExternalPlayback=true;player.isMuted=true;self.player=player
   externalObservation=player.observe(\.isExternalPlaybackActive){[weak self] _,_ in DispatchQueue.main.async{self?.externalChanges+=1}}
   let row=NSStackView();row.orientation = .horizontal;row.alignment = .centerY;row.spacing=16
   let video=AVPlayerView();video.player=player;video.controlsStyle = .none;video.videoGravity = .resizeAspect;video.setAccessibilityLabel("Live video for display \(display)");video.widthAnchor.constraint(equalToConstant:160).isActive=true;video.heightAnchor.constraint(equalToConstant:90).isActive=true;playerView=video;row.addArrangedSubview(video)
   let column=NSStackView();column.orientation = .vertical;column.alignment = .leading;column.spacing=6;column.widthAnchor.constraint(equalToConstant:270).isActive=true
   column.addArrangedSubview(text("Choose an AirPlay receiver →",16,true));let status=text("Preparing live video…",13);statusLabel=status;column.addArrangedSubview(status);row.addArrangedSubview(column)
   let picker=AVRoutePickerView();picker.player=player;picker.delegate=self;picker.toolTip="Choose receiver for display \(display)";picker.setAccessibilityLabel("Choose AirPlay receiver for display \(display)");picker.isRoutePickerButtonBordered=true;picker.setRoutePickerButtonColor(NSColor(calibratedRed:0.42,green:0.30,blue:0.90,alpha:1),for:.normal);picker.widthAnchor.constraint(equalToConstant:100).isActive=true;picker.heightAnchor.constraint(equalToConstant:44).isActive=true;row.addArrangedSubview(picker);root.addArrangedSubview(row)
   let actions=NSStackView();actions.orientation = .horizontal;actions.spacing=12
   if count>1{let next=display%count+1;let button=NSButton(title:"Choose display \(next) →",target:self,action:#selector(nextDisplay));button.bezelStyle = .rounded;actions.addArrangedSubview(button)}
   let back=NSButton(title:"Back to Lucent",target:self,action:#selector(backToLucent));back.bezelStyle = .rounded;actions.addArrangedSubview(back);root.addArrangedSubview(actions)
   root.addArrangedSubview(text("Closing this picker keeps the video running. Disconnect in Lucent to stop it. AirPlay is buffered; a selected route does not confirm the current cue on the physical display.",12))
   let window=NSWindow(contentRect:NSRect(x:0,y:0,width:640,height:390),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false);window.title="Lucent · Display \(display) · \(display==3 ? "Lyrics + chords":"Lyrics")";window.delegate=self;window.level = .floating;window.hidesOnDeactivate=false;window.collectionBehavior=[.moveToActiveSpace,.fullScreenAuxiliary]
   let panel=LucentPanel(frame:NSRect(x:0,y:0,width:640,height:390));panel.addSubview(root);window.contentView=panel
   NSLayoutConstraint.activate([root.leadingAnchor.constraint(equalTo:panel.leadingAnchor,constant:28),root.trailingAnchor.constraint(equalTo:panel.trailingAnchor,constant:-28),root.topAnchor.constraint(equalTo:panel.topAnchor,constant:28),root.bottomAnchor.constraint(lessThanOrEqualTo:panel.bottomAnchor,constant:-28)])
   self.window=window;window.center()
   if snapshot || config["show"] as? Bool == true{self.present()}else{window.orderOut(nil)}
   if snapshot{DispatchQueue.main.asyncAfter(deadline:.now()+0.3){[weak self] in guard let self else{return};panel.layoutSubtreeIfNeeded();if let image=panel.bitmapImageRepForCachingDisplay(in:panel.bounds){panel.cacheDisplay(in:panel.bounds,to:image);if let png=image.representation(using:.png,properties:[:]){try? png.write(to:URL(fileURLWithPath:self.configuration).deletingLastPathComponent().appendingPathComponent("routes-preview.png"),options:.atomic)}};self.report("snapshot");self.shutdown()};return}
   player.play()
   Timer.scheduledTimer(withTimeInterval:1,repeats:true){[weak self] _ in
    guard let self,let player=self.player,let video=self.playerView else{return}
    if Date().timeIntervalSince(self.lastHeartbeat)>5{self.shutdown();return}
    let active=player.isExternalPlaybackActive,failed=player.currentItem?.status == .failed
    if active && !self.wasExternal && player.timeControlStatus == .paused{player.play()}
    self.wasExternal=active
    self.holdNearLive(player,active)
    self.statusLabel?.stringValue=failed ? "Video failed · retry this display in Lucent":active ? "AirPlay selected · buffered video":video.isReadyForDisplay ? "Video ready · choose receiver →":"Loading live video…"
    let time=player.currentTime().seconds
    self.report("route-status",["active":active,"ready":player.currentItem?.status == .readyToPlay && (video.isReadyForDisplay || active),"videoReady":video.isReadyForDisplay,"time":time.isFinite && time>=0 ? time:0,"waiting":player.timeControlStatus == .waitingToPlayAtSpecifiedRate,"failed":failed,"evidence":self.evidence(player)])
   }
   DispatchQueue.global(qos:.utility).async{[weak self] in while let line=readLine(){if line=="ping"{DispatchQueue.main.async{self?.lastHeartbeat=Date()}}else if line=="hide"{DispatchQueue.main.async{self?.window?.orderOut(nil)}}else if line=="focus"{DispatchQueue.main.async{self?.present()}}};DispatchQueue.main.async{self?.shutdown()}}
   report("route-ready")
  }catch{report("error");exit(2)}
 }
 // An accessory app is not always allowed to activate itself, so the picker is
 // also ordered front regardless; it must never open behind the operator window.
 func present(){window?.makeKeyAndOrderFront(nil);window?.orderFrontRegardless();NSApp.activate(ignoringOtherApps:true)}
 @objc func nextDisplay(){window?.orderOut(nil);report("select",["nextDisplay":display%count+1])}
 @objc func backToLucent(){window?.orderOut(nil);report("operator")}
 func windowShouldClose(_ sender:NSWindow)->Bool{backToLucent();return false}
 func shutdown(){player?.pause();player?.replaceCurrentItem(with:nil);NSApp.terminate(nil)}
}
let arguments=CommandLine.arguments
if arguments.count>=2 && arguments[1]=="discover" { let discovery=Discovery();discovery.start();RunLoop.main.run() }
else if arguments.count==3 && ["routes","routes-snapshot"].contains(arguments[1]) { let application=NSApplication.shared;application.setActivationPolicy(.accessory);let delegate=RouteWindow(arguments[2],snapshot:arguments[1]=="routes-snapshot");application.delegate=delegate;application.run();withExtendedLifetime(delegate){} }
else if arguments.count==3 && arguments[1]=="encode" { do { try encode(arguments[2]) } catch { let reason=error as NSError;emit(["type":"error","message":"Native cast encoding could not start.","detail":["stage":"init","attempt":1,"domain":String(reason.domain.prefix(64)),"code":reason.code]]);exit(1) } }
else { fputs("LucentCast discover | encode <private-stream-folder>\n",stderr);exit(2) }
