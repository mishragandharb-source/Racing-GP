'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const files=fs.readdirSync(path.join(__dirname,'public'));
const types={html:'text/html',css:'text/css',js:'text/javascript'};
const server=http.createServer((req,res)=>{
  let name=req.url.split('?')[0].slice(1)||'index.html';
  if(!files.includes(name)){res.writeHead(404);res.end('Not found');return}
  res.setHeader('Content-Type',types[name.split('.').pop()]+'; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  fs.createReadStream(path.join(__dirname,'public',name)).pipe(res);
});
server.listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log('Racing gp ready at http://127.0.0.1:'+server.address().port));

