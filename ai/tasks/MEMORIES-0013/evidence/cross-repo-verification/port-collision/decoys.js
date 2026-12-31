const http=require('http');
(async()=>{const p0=http.createServer().listen(0);await new Promise(r=>p0.once('listening',r));const b=p0.address().port;p0.close();
let n=0,hits=0;for(let p=b+15;p<b+900&&p<65535;p+=15){const s=http.createServer((q,r)=>{hits++;r.statusCode=401;r.end()});await new Promise(r=>{s.once('error',()=>r());s.listen(p,'127.0.0.1',()=>{n++;r()})})}
console.log('decoys',n,'from',b);process.on('SIGTERM',()=>{console.log('requests answered by decoys',hits);process.exit(0)})})();
