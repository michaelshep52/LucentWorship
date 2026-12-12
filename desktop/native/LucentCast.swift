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
 init(_ folder:URL) { self.folder=folder }
 func assetWriter(_ writer:AVAssetWriter,didOutputSegmentData data:Data,segmentType:AVAssetSegmentType,segmentReport:AVAssetSegmentReport?) {
  lock.lock();defer { lock.unlock() }
  do {
   if segmentType == .initialization { try data.write(to:folder.appendingPathComponent("init.mp4"),options:.atomic);return }
   let duration=segmentReport?.trackReports.first?.duration.seconds ?? 1
   let safeDuration=duration.isFinite && duration>0 ? duration:1
   let number=sequence;sequence+=1
   try data.write(to:folder.appendingPathComponent("segment-\(number).m4s"),options:.atomic)
   segments.append((number,safeDuration))
   if segments.count>12 { let old=segments.removeFirst();try? FileManager.default.removeItem(at:folder.appendingPathComponent("segment-\(old.0).m4s")) }
   let target=Int(ceil(segments.map{$0.1}.max() ?? 2))
   var playlist="#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:\(max(1,target))\n#EXT-X-MEDIA-SEQUENCE:\(segments.first?.0 ?? 0)\n#EXT-X-INDEPENDENT-SEGMENTS\n#EXT-X-MAP:URI=\"init.mp4\"\n"
   for (index,length) in segments { playlist += String(format:"#EXTINF:%.6f,\nsegment-%d.m4s\n",length,index) }
   try Data(playlist.utf8).write(to:folder.appendingPathComponent("live.m3u8"),options:.atomic)
   emit(["type":"segment","number":number,"duration":safeDuration])
  } catch { emit(["type":"error","message":"The local cast stream could not be written."]) }
 }
}
func readExact(_ count:Int)->Data? { var result=Data();while result.count<count { guard let data=try? FileHandle.standardInput.read(upToCount:count-result.count),!data.isEmpty else { return nil };result.append(data) };return result }
func encode(_ folder:String)throws {
 let width=1280,height=720,fps=10
 let url=URL(fileURLWithPath:folder,isDirectory:true);try FileManager.default.createDirectory(at:url,withIntermediateDirectories:true)
 let delegate=SegmentWriter(url),writer=AVAssetWriter(contentType:.mpeg4Movie)
 writer.outputFileTypeProfile = .mpeg4AppleHLS;writer.preferredOutputSegmentInterval=CMTime(value:1,timescale:1);writer.initialSegmentStartTime = .zero;writer.delegate=delegate
 let settings:[String:Any]=[AVVideoCodecKey:AVVideoCodecType.h264,AVVideoWidthKey:width,AVVideoHeightKey:height,AVVideoCompressionPropertiesKey:[AVVideoAverageBitRateKey:2_000_000,AVVideoExpectedSourceFrameRateKey:fps,AVVideoMaxKeyFrameIntervalKey:fps,AVVideoAllowFrameReorderingKey:false,AVVideoProfileLevelKey:AVVideoProfileLevelH264MainAutoLevel]]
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
   if !adaptor.append(image,withPresentationTime:CMTime(value:Int64(milliseconds),timescale:1000)) { emit(["type":"error","message":"The local video encoder stopped."]) }
  }
 }
 input.markAsFinished();let done=DispatchSemaphore(value:0);writer.finishWriting { done.signal() };_ = done.wait(timeout:.now()+5)
 withExtendedLifetime(delegate) {}
}
final class LucentPanel:NSView { override var isOpaque:Bool { true };override func draw(_ dirtyRect:NSRect){NSColor.windowBackgroundColor.setFill();bounds.fill();super.draw(dirtyRect)} }
final class RouteWindow: NSObject, NSApplicationDelegate, NSWindowDelegate, @unchecked Sendable {
 let configuration:String
 let snapshot:Bool
 var window:NSWindow?
 var players:[AVPlayer]=[]
 var playerViews:[AVPlayerView]=[]
 var labels:[NSTextField]=[]
 var lastHeartbeat=Date()
 init(_ configuration:String,snapshot:Bool=false){self.configuration=configuration;self.snapshot=snapshot}
 func applicationDidFinishLaunching(_ notification:Notification){
  do{
   let data=try Data(contentsOf:URL(fileURLWithPath:configuration))
   guard let config=try JSONSerialization.jsonObject(with:data) as? [String:Any],let streams=config["outputs"] as? [[String:String]],streams.count>=1,streams.count<=3 else {throw NSError(domain:"LucentRoutes",code:1)}
   let root=NSStackView();root.orientation = .vertical;root.alignment = .leading;root.spacing=16;root.translatesAutoresizingMaskIntoConstraints=false
   func text(_ value:String,_ size:CGFloat,_ bold:Bool=false)->NSTextField{let label=NSTextField(wrappingLabelWithString:value);label.font=bold ? .boldSystemFont(ofSize:size):.systemFont(ofSize:size);label.preferredMaxLayoutWidth=644;label.widthAnchor.constraint(lessThanOrEqualToConstant:644).isActive=true;if !bold {label.textColor = .secondaryLabelColor};return label}
   root.addArrangedSubview(text("LUCENT · WIRELESS DISPLAYS",11,true));root.addArrangedSubview(text("Choose your AirPlay displays",24,true))
   root.addArrangedSubview(text("Choose a receiver for each output below. Displays 1 and 2 carry matching lyrics; display 3 carries chords. Keep this window and Lucent open.",14))
   for (index,output) in streams.enumerated(){
    guard let address=output["url"],let url=URL(string:address),url.scheme=="http",url.user==nil,url.password==nil,url.query==nil,url.fragment==nil,url.path.range(of:"^/cast/[a-f0-9]{64}/live\\.m3u8$",options:.regularExpression) != nil,let host=url.host else {throw NSError(domain:"LucentRoutes",code:2)}
    let ip=host.split(separator:".").compactMap{Int($0)};guard ip.count==4,ip.allSatisfy({$0>=0 && $0<=255}),ip[0]==10 || ip[0]==127 || ip[0]==192 && ip[1]==168 || ip[0]==172 && ip[1]>=16 && ip[1]<=31 else {throw NSError(domain:"LucentRoutes",code:3)}
    let player=AVPlayer(url:url);player.allowsExternalPlayback=true;player.isMuted=true;players.append(player)
    let row=NSStackView();row.orientation = .horizontal;row.alignment = .centerY;row.spacing=16
    // A video-only AVPlayer without a presentation layer can remain indefinitely
    // waiting for video output. Keep a real, visible video view for every route.
    let video=AVPlayerView();video.player=player;video.controlsStyle = .none;video.videoGravity = .resizeAspect;video.setAccessibilityLabel("Live video for display \(index+1)");video.widthAnchor.constraint(equalToConstant:160).isActive=true;video.heightAnchor.constraint(equalToConstant:90).isActive=true;playerViews.append(video);row.addArrangedSubview(video)
    let column=NSStackView();column.orientation = .vertical;column.alignment = .leading;column.spacing=6;column.widthAnchor.constraint(equalToConstant:300).isActive=true;column.addArrangedSubview(text("Display \(index+1) · \(index==2 ? "Lyrics + chords":"Lyrics")",17,true))
    let status=text("Choose an AirPlay receiver →",13);labels.append(status);column.addArrangedSubview(status);row.addArrangedSubview(column)
    let picker=AVRoutePickerView();picker.toolTip="Choose AirPlay receiver for display \(index+1)";picker.setAccessibilityLabel("Choose AirPlay receiver for display \(index+1)");picker.player=player;picker.isRoutePickerButtonBordered=true;picker.setRoutePickerButtonColor(NSColor(calibratedRed:0.42,green:0.30,blue:0.90,alpha:1),for:.normal);picker.widthAnchor.constraint(equalToConstant:120).isActive=true;picker.heightAnchor.constraint(equalToConstant:44).isActive=true;row.addArrangedSubview(picker)
    root.addArrangedSubview(row);if !snapshot {player.play()}
   }
   root.addArrangedSubview(text("Video streaming is buffered. Rehearse cue timing and disconnect recovery before a service. Requires AirPlay video receivers; this does not connect Google Cast or bare monitors.",12))
   let window=NSWindow(contentRect:NSRect(x:0,y:0,width:700,height:340+streams.count*90),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false);window.title="Lucent · Wireless displays";window.delegate=self;let panel=LucentPanel(frame:NSRect(x:0,y:0,width:700,height:340+streams.count*90));panel.addSubview(root);window.contentView=panel;NSLayoutConstraint.activate([root.leadingAnchor.constraint(equalTo:panel.leadingAnchor,constant:28),root.trailingAnchor.constraint(equalTo:panel.trailingAnchor,constant:-28),root.topAnchor.constraint(equalTo:panel.topAnchor,constant:28),root.bottomAnchor.constraint(lessThanOrEqualTo:panel.bottomAnchor,constant:-28)]);window.center();window.makeKeyAndOrderFront(nil);self.window=window;NSApp.activate(ignoringOtherApps:true)
   if snapshot {DispatchQueue.main.asyncAfter(deadline:.now()+0.3){[weak self] in guard let self else{return};panel.layoutSubtreeIfNeeded();if let image=panel.bitmapImageRepForCachingDisplay(in:panel.bounds){panel.cacheDisplay(in:panel.bounds,to:image);if let png=image.representation(using:.png,properties:[:]){try? png.write(to:URL(fileURLWithPath:self.configuration).deletingLastPathComponent().appendingPathComponent("routes-preview.png"),options:.atomic)}};emit(["type":"snapshot","outputs":streams.count]);self.shutdown()};return}
   Timer.scheduledTimer(withTimeInterval:1,repeats:true){[weak self] _ in guard let self else{return};if Date().timeIntervalSince(self.lastHeartbeat)>5{self.shutdown();return};for(index,player)in self.players.enumerated(){let active=player.isExternalPlaybackActive;self.labels[index].stringValue=active ? "AirPlay route active · buffered video":player.currentItem?.status == .failed ? "Playback failed · choose another receiver":self.playerViews[index].isReadyForDisplay ? "Video ready · choose an AirPlay receiver →":"Loading live video…"};emit(["type":"routes","active":self.players.map{$0.isExternalPlaybackActive},"ready":self.players.enumerated().map{index,player in player.currentItem?.status == .readyToPlay && (self.playerViews[index].isReadyForDisplay || player.isExternalPlaybackActive)},"videoReady":self.playerViews.map{$0.isReadyForDisplay},"time":self.players.map{let value=$0.currentTime().seconds;return value.isFinite ? value:0},"failed":self.players.map{$0.currentItem?.status == .failed}])}
   DispatchQueue.global(qos:.utility).async{[weak self] in while let line=readLine(){if line=="ping"{DispatchQueue.main.async{self?.lastHeartbeat=Date()}} else if line=="focus"{DispatchQueue.main.async{self?.window?.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)}}};DispatchQueue.main.async{self?.shutdown()}}
   emit(["type":"routes-ready","outputs":streams.count])
  }catch{emit(["type":"error","message":"AirPlay output selection could not start."]);shutdown()}
 }
 func shutdown(){for player in players{player.pause();player.replaceCurrentItem(with:nil)};NSApp.terminate(nil)}
 func windowWillClose(_ notification:Notification){shutdown()}
}
let arguments=CommandLine.arguments
if arguments.count>=2 && arguments[1]=="discover" { let discovery=Discovery();discovery.start();RunLoop.main.run() }
else if arguments.count==3 && ["routes","routes-snapshot"].contains(arguments[1]) { let application=NSApplication.shared;application.setActivationPolicy(.accessory);let delegate=RouteWindow(arguments[2],snapshot:arguments[1]=="routes-snapshot");application.delegate=delegate;application.run();withExtendedLifetime(delegate){} }
else if arguments.count==3 && arguments[1]=="encode" { do { try encode(arguments[2]) } catch { emit(["type":"error","message":"Native cast encoding could not start: \(error.localizedDescription)"]);exit(1) } }
else { fputs("LucentCast discover | encode <private-stream-folder>\n",stderr);exit(2) }
