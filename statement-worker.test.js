import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
function parser(){let result;const ctx=vm.createContext({console,Uint8Array,ArrayBuffer,Date,postMessage:r=>result=r});ctx.importScripts=path=>vm.runInContext(fs.readFileSync(path,'utf8'),ctx);vm.runInContext(fs.readFileSync('statement-worker.js','utf8'),ctx);return {ctx,read:data=>{result=undefined;ctx.onmessage({data});return result}}}
test('Vendored parser reads UTF-8 CSV and Excel dates without network or formulas',()=>{
 const p=parser();const csv=new TextEncoder().encode('\uFEFFNgày,Diễn giải,Ghi nợ,Ghi có\r\n01/03/2025,Ăn trưa,35000,0').buffer;
 const parsed=p.read(csv);assert.ok(!parsed.error,parsed.error);assert.equal(parsed.sheets[0].rows[1][1],'Ăn trưa');
 assert.equal(parsed.sheets[0].rows[1][0],'01/03/2025');
 const X=p.ctx.XLSX,book=X.utils.book_new(),sheet=X.utils.aoa_to_sheet([['Ngày','Chi'],[45717,35000]]);sheet.A2.z='dd/mm/yyyy';X.utils.book_append_sheet(book,sheet,'Sao kê');
 const result=p.read(X.write(book,{bookType:'xlsx',type:'array'}));assert.ok(!result.error,result.error);assert.equal(result.sheets[0].rows[1][0],45717);
});
