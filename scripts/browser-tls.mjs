/** Trust only the disposable test certificate; never change OS/browser trust. */
import {X509Certificate,createHash} from 'node:crypto';
import {ensurePhoneIdentity} from '../desktop/secure-phone.cjs';
export function browserTLS(directory,addresses,engine){
 const identity=ensurePhoneIdentity(directory,addresses);
 const spki=createHash('sha256').update(new X509Certificate(identity.tlsOptions.cert).publicKey.export({type:'spki',format:'der'})).digest('base64');
 return {tlsOptions:identity.tlsOptions,args:engine==='webkit'?[]:['--ignore-certificate-errors-spki-list='+spki],context:engine==='webkit'?{ignoreHTTPSErrors:true}:{}};
}
