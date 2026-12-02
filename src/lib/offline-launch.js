export function inspectOfflineWorker(worker, repair = false, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (!worker || worker.state !== 'activated') { reject(new Error('Offline launch is not active. Run Prepare offline launch with the local server running.')); return; }
    const channel = new MessageChannel();
    const finish = () => { clearTimeout(timer); channel.port1.close(); };
    const timer = setTimeout(() => { finish(); reject(new Error('Offline file check timed out. Reconnect and prepare offline launch again.')); }, timeoutMs);
    channel.port1.onmessage = ({ data }) => {
      finish();
      if (data?.error) reject(new Error(data.error));
      else if (!Array.isArray(data?.missing)) reject(new Error('Offline worker needs an update. Reconnect, prepare, then close all Lucent windows and reopen.'));
      else resolve(data);
    };
    try { worker.postMessage({ type: repair ? 'lucent-repair' : 'lucent-check' }, [channel.port2]); }
    catch (error) { finish(); reject(error); }
  });
}
export function waitForWorker(worker, timeoutMs = 30000, requireActivation = false) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); reject(new Error('Offline installation timed out. Reconnect and prepare again.')); }, timeoutMs);
    const cleanup = () => { clearTimeout(timer); worker.removeEventListener('statechange', check); };
    function check() {
      if (worker.state === 'redundant') { cleanup(); reject(new Error('Offline installation failed. Reconnect and prepare again.')); }
      else if (worker.state === 'activated' || (!requireActivation && worker.state === 'installed')) { cleanup(); resolve(undefined); }
    }
    worker.addEventListener('statechange', check); check();
  });
}
