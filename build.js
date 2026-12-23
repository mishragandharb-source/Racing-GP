'use strict';
// Assemble a portable, offline copy using only Node's built-in filesystem support.
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'public',name),'utf8');
// Serve the same game from the repository root on GitHub Pages.
const entry=read('index.html');
fs.writeFileSync(path.join(__dirname,'index.html'),entry.replace('<head>','<head>\n<base href="./public/">'));
let html=entry
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>');
if(/<script src=|<link rel="stylesheet"/.test(html))throw new Error('Unexpected asset reference');
fs.writeFileSync(path.join(__dirname,'Racing-gp.html'),html);
console.log('Built Racing-gp.html');
