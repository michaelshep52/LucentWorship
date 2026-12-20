import test from 'node:test';
import assert from 'node:assert/strict';
import {networkAddresses} from '../desktop/network.cjs';
const ip=(address,internal=false)=>({address,internal});
test('phone addresses prefer the physical LAN and identify VPN/VM alternatives',()=>{
 const addresses=networkAddresses({utun0:[ip('100.116.1.2')],docker0:[ip('172.17.0.1')],en0:[ip('192.168.1.51')],en1:[ip('10.0.0.5')]},47832);
 assert.deepEqual(addresses.map(item=>item.kind),['lan','lan','other','other']);
 assert.equal(addresses[0].url,'http://192.168.1.51:47832');
 assert.ok(addresses.every(item=>!item.url.includes('localhost')));
});
test('phone addresses exclude loopback, unusable IPv4, IPv6 and duplicates',()=>{
 assert.deepEqual(networkAddresses({lo:[ip('127.0.0.1',true)],en0:[ip('169.254.2.1'),ip('0.0.0.0'),ip('224.1.1.1'),ip('::1'),ip('10.1.2.3')],en1:[ip('10.1.2.3')],down:null},47832),[{name:'en0',url:'http://10.1.2.3:47832',kind:'lan'}]);
 assert.deepEqual(networkAddresses({},47832),[]);
});
test('Windows Hyper-V, VMware and VPN adapters never outrank Wi-Fi for TVs',()=>{
 const addresses=networkAddresses({'vEthernet (Default Switch)':[{address:'172.27.80.1',internal:false,netmask:'255.255.240.0'}],'VMware Network Adapter VMnet8':[ip('192.168.56.1')],'Wi-Fi':[{address:'192.168.1.40',internal:false,netmask:'255.255.255.0'}]},47835);
 assert.equal(addresses[0].url,'http://192.168.1.40:47835');assert.equal(addresses[0].netmask,'255.255.255.0');
 assert.deepEqual(addresses.slice(1).map(item=>item.kind),['other','other']);
});
test('same-subnet check matches the TV network only',async()=>{
 const {sameSubnet}=await import('../desktop/network.cjs');
 assert.equal(sameSubnet('192.168.1.40','192.168.1.77','255.255.255.0'),true);
 assert.equal(sameSubnet('172.27.80.1','192.168.1.77','255.255.240.0'),false);
 assert.equal(sameSubnet('10.0.0.5','10.0.200.9','255.255.0.0'),true);
 assert.equal(sameSubnet('192.168.1.40','192.168.1.77',undefined),false);
});
