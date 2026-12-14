import test from 'node:test';import assert from 'node:assert/strict';
import {initial,changeTransaction,balances,closeMonth,report,autoClose,validate} from './core.js';
function setup(){const s=initial();s.funds=[{id:'lunch',name:'Ăn trưa',color:'#228855',icon:'🍜',archived:false},{id:'fun',name:'Đi chơi',color:'#558822',icon:'🎉',archived:false}];return s}
const tx=(type,amount,from='',to='',date='2025-01-05')=>({type,amount,from,to,date,note:'',category:type==='income'?'salary':type==='expense'?'food':''});
function scenario(){let s=setup();for(const t of [tx('income',10000000,'','general'),tx('transfer',1000000,'general','lunch'),tx('transfer',500000,'general','fun'),tx('expense',100000,'lunch')])s=changeTransaction(s,t);return s}
 test('Kịch bản nghiệm thu và chốt tháng bảo toàn tổng tiền',()=>{let s=scenario();assert.deepEqual(balances(s),{general:8500000,lunch:900000,fun:500000});s=closeMonth(s,'2025-01');assert.deepEqual(balances(s),{general:9900000,lunch:0,fun:0});assert.equal(report(s,'2025-01').expense,100000);assert.equal(report(s,'2025-01').income,10000000);assert.equal(s.closings[0].items.reduce((a,i)=>a+i.amount,0),1400000)});
 test('Từ chối số tiền 0, âm, thập phân và vượt số nguyên an toàn',()=>{for(const n of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>changeTransaction(setup(),tx('income',n,'','general')))});
 test('Không chi hoặc chuyển quá số dư',()=>{assert.throws(()=>changeTransaction(setup(),tx('expense',1,'general')));assert.throws(()=>changeTransaction(scenario(),tx('transfer',900001,'lunch','general')))});
 test('Sửa và xóa thu nhập không được làm âm lịch sử',()=>{const s=scenario(),id=s.transactions[0].id;assert.throws(()=>changeTransaction(s,null,id));assert.throws(()=>changeTransaction(s,tx('income',10,'','general'),id));assert.equal(balances(s).general,8500000)});
 test('Sửa/xóa chi tính lại số dư và báo cáo',()=>{const s=scenario(),id=s.transactions.at(-1).id;const n=changeTransaction(s,tx('expense',200000,'lunch'),id);assert.equal(balances(n).lunch,800000);assert.equal(report(n,'2025-01').expense,200000);assert.equal(balances(changeTransaction(n,null,id)).lunch,1000000)});
 test('Giao dịch lùi ngày không được dựa vào thu nhập tương lai',()=>assert.throws(()=>changeTransaction(scenario(),tx('expense',1,'general','','2025-01-01'))));
 test('Chốt trùng và thay đổi tháng đã chốt bị từ chối',()=>{const s=closeMonth(scenario(),'2025-01');assert.throws(()=>closeMonth(s,'2025-01'));assert.throws(()=>changeTransaction(s,null,s.transactions[0].id));assert.throws(()=>changeTransaction(s,tx('income',1,'','general')))});
 test('Chốt tháng cũ không phá số dư tháng sau',()=>{let s=scenario();s=changeTransaction(s,tx('expense',200000,'lunch','','2025-02-02'));assert.throws(()=>closeMonth(s,'2025-01'))});
 test('Tự chốt tuần tự, không chạy sớm hoặc lặp',()=>{let s=scenario();s.settings={autoClose:true,closingDay:5};assert.equal(autoClose(s,'2025-03-04'),s);s=autoClose(s,'2025-03-05');assert.deepEqual(s.closings.map(c=>c.month),['2025-01','2025-02']);assert.equal(autoClose(s,'2025-03-06'),s);assert.equal(report(s,'2025-01').expense,100000)});
 test('Kiểm tra bản sao lưu, schema, ngày và ID',()=>{const s=scenario();assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s);assert.throws(()=>validate({...s,schemaVersion:99}));assert.throws(()=>validate({...s,transactions:[...s.transactions,s.transactions[0]]}));assert.throws(()=>changeTransaction(s,tx('income',1,'','general','2025-02-30')))});
 test('Chuyển giữa quỹ và tiền chung giữ nguyên tổng và không vào báo cáo',()=>{const s=scenario(),n=changeTransaction(s,tx('transfer',300000,'lunch','general'));assert.equal(balances(n).general,8800000);assert.equal(balances(n).lunch,600000);assert.equal(report(n,'2025-01').expense,100000);assert.throws(()=>changeTransaction(s,tx('transfer',1,'lunch','fun')))});
 test('Quỹ lưu trữ không nhận giao dịch mới',()=>{let s=scenario();s.funds[0].archived=true;assert.throws(()=>changeTransaction(s,tx('transfer',1,'general','lunch')))});

import {daily,habits,billsFor,parseMoney} from './core.js';
function planned(){
  const s=scenario();
  s.funds[1].target=2000000;
  s.bills.push({id:'rent',name:'Tiền nhà',day:31,start:'2025-01',amount:1000000,category:'life'});
  return validate(s);
}
test('Sao lưu cũ giữ giao dịch khi nâng cấp',()=>{
  const s=scenario();delete s.bills;s.schemaVersion=1;
  const n=validate(JSON.parse(JSON.stringify(s)));
  assert.equal(n.schemaVersion,3);assert.deepEqual(n.bills,[]);
  assert.deepEqual(balances(n),balances(s));
});
test('Quỹ tiết kiệm giữ số dư khi chốt và chỉ rút bằng chuyển tiền',()=>{
  const s=planned(),n=closeMonth(s,'2025-01');
  assert.deepEqual(balances(n),{general:9400000,lunch:0,fun:500000});
  assert.equal(n.closings[0].items.length,1);
  assert.throws(()=>changeTransaction(s,tx('expense',1,'fun')));
  assert.equal(balances(changeTransaction(s,tx('transfer',500000,'fun','general'))).fun,0);
});
test('Ngân sách chia cả hôm nay, trừ đúng một lần, bỏ qua tiết kiệm',()=>{
  const d=daily(planned(),'2025-01-05');
  assert.equal(d.days,27);assert.equal(d.reserve,1000000);
  assert.equal(d.rows.length,2);assert.equal(d.rows[1].limit,37037);
  assert.equal(d.rows[1].left,0);assert.equal(d.left,277777);
});
test('Ghi trả, chặn trùng, xóa để mở lại và lặp vào cuối tháng ngắn',()=>{
  const s=planned(),t={...tx('expense',1000000,'general'),billId:'rent'};
  const n=changeTransaction(s,t);
  assert.equal(daily(n,t.date).reserve,0);
  assert.equal(daily(n,t.date).left,daily(s,t.date).left);
  assert.throws(()=>changeTransaction(n,t));
  assert.equal(billsFor(n,'2025-02')[0].due,'2025-02-28');
  assert.equal(billsFor(n,'2025-02')[0].paid,undefined);
  assert.equal(daily(changeTransaction(n,null,n.transactions.at(-1).id),t.date).reserve,1000000);
  n.bills[0].stop='2025-02';assert.equal(billsFor(n,'2025-02').length,0);
});
test('Ghi nhanh không làm tròn hoặc nhận số âm',()=>{
  assert.deepEqual(['35k','1tr5','1tr05','20.000'].map(parseMoney),[35000,1500000,1050000,20000]);
  for(const x of ['-1','0','2.5','1k0001','3e4','1tr2k'])assert.throws(()=>parseMoney(x));
});
test('So cùng kỳ bỏ giao dịch chuyển và phần cuối tháng trước',()=>{
  let s=scenario();
  s=changeTransaction(s,tx('expense',300000,'general','','2025-01-22'));
  s=changeTransaction(s,tx('expense',50000,'general','','2025-02-02'));
  const h=habits(s,'2025-02','2025-02-10');
  assert.equal(h.diff,-50000);assert.equal(h.average,5000);assert.equal(h.count,1);
});

test('Dữ liệu phiên bản VCB vẫn đọc được sau khi gỡ giao diện thanh toán',()=>{
 let s=scenario();
 s.payments.push({id:'legacy-payment',status:'confirmed',bank:'970436',account:'123456',amount:100000,from:'lunch',category:'food',note:'Cơm',createdAt:'2025-01-05T12:00:00Z',transactionId:s.transactions.at(-1).id});
 s.transactions.at(-1).paymentId='legacy-payment';
 const restored=validate(JSON.parse(JSON.stringify(s)));
 assert.equal(restored.schemaVersion,3);
 assert.equal(restored.payments.length,1);
 assert.equal(report(restored,'2025-01').expense,100000);
 assert.equal(balances(restored).lunch,900000);
 assert.equal(changeTransaction(restored,null,restored.transactions.at(-1).id).payments.length,1);
});
