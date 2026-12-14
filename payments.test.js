import test from 'node:test';import assert from 'node:assert/strict';
import {initial,changeTransaction,balances,validate} from './core.js';
import {crc,parseQR,draft,resolvePayment} from './payments.js';
const payload='00020101021138540010A00000072701240006970436011010319334300208QRIBFTTA53037045802VN62220818Thanh toan hoa don63040F25';
const date='2025-01-05';
function funded(){return changeTransaction(initial(),{type:'income',to:'general',from:'',amount:1000000,date,category:'salary',note:''})}
const data={bank:'970436',account:'0012345',amount:100000,from:'general',category:'food',note:'Ăn trưa'};
test('Known VietQR checksum and account are parsed',()=>{assert.equal(crc('123456789'),'29B1');assert.equal(crc(payload.slice(0,-4)),'0F25');assert.deepEqual(parseQR(payload),{bank:'970436',account:'1031933430',amount:'',note:'Thanh toan hoa don'});assert.throws(()=>parseQR(payload.replace('103193','103194')));assert.throws(()=>parseQR('https://example.com'));});
test('Pending survives backup without changing money; confirmation is once only',()=>{const s=draft(funded(),data),p=s.payments[0];assert.equal(balances(s).general,1000000);const n=resolvePayment(validate(JSON.parse(JSON.stringify(s))),p.id,'confirm',date);assert.equal(balances(n).general,900000);assert.equal(n.transactions.at(-1).paymentId,p.id);assert.throws(()=>resolvePayment(n,p.id,'confirm',date));});
test('Cancel never changes money or allows confirmation',()=>{const s=draft(funded(),data),id=s.payments[0].id,n=resolvePayment(s,id,'cancel');assert.equal(balances(n).general,1000000);assert.throws(()=>resolvePayment(n,id,'confirm',date));});
test('Check balance again at confirmation after other expenses',()=>{let s=draft(funded(),data);s=changeTransaction(s,{type:'expense',from:'general',to:'',amount:950000,category:'food',note:'',date});assert.throws(()=>resolvePayment(s,s.payments[0].id,'confirm',date));assert.equal(s.payments[0].status,'pending');assert.throws(()=>draft(funded(),{...data,amount:2000000}));});
