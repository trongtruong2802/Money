import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,validate,changeTransaction,balances,accountBalances,reconcile,report,closeMonth,backupStatus} from './core.js';
import {statementAmount,statementDate,previewStatement,importStatement} from './statements.js';
const day='2025-03-01',account='account-default';
const income=(amount,date=day)=>({type:'income',amount,date,account,to:'general',from:'',category:'salary',note:'Lương'});
const expense=amount=>({type:'expense',amount,date:day,account,from:'general',to:'',category:'food',note:'Cơm'});
function setup(){let s=initial();s.accounts.push({id:'cash',name:'Tiền mặt',kind:'cash',archived:false});return changeTransaction(s,income(1000000))}
const sum=b=>Object.values(b).reduce((a,v)=>a+v,0);
const map={date:'0',note:'1',debit:'2',credit:'3',ref:'4',mode:'split'};
const defaults={income:'salary',expense:'food',fund:'general',reverse:false};

test('Migration v3 preserves ledger/funds and assigns old income/expenses to one account',()=>{
 const s=setup();s.schemaVersion=3;delete s.accounts;for(const t of s.transactions)delete t.account;
 const before=JSON.stringify(s.transactions),n=validate(structuredClone(s));
 assert.equal(n.schemaVersion,4);assert.equal(n.accounts.length,1);assert.equal(sum(accountBalances(n)),1000000);
 assert.equal(JSON.stringify(s.transactions),before);assert.deepEqual(balances(n),balances(s));
 assert.equal(validate(n),n);
});
test('Transfer accounts changes location only; expense affects account and fund once',()=>{
 let s=setup();s.funds.push({id:'lunch',name:'Ăn trưa',icon:'🍜',color:'#123456',archived:false});
 s=changeTransaction(s,{type:'transfer',from:'general',to:'lunch',amount:300000,date:day,category:'',note:''});
 s=changeTransaction(s,{type:'account_transfer',fromAccount:account,toAccount:'cash',amount:200000,date:day,note:'Rút tiền'});
 assert.deepEqual(accountBalances(s),{[account]:800000,cash:200000});assert.equal(sum(balances(s)),1000000);
 s=changeTransaction(s,{...expense(35000),account:'cash',from:'lunch'});
 assert.equal(accountBalances(s).cash,165000);assert.equal(balances(s).lunch,265000);assert.equal(report(s,'2025-03').expense,35000);
 const closed=closeMonth(s,'2025-03');assert.deepEqual(accountBalances(closed),accountBalances(s));assert.equal(sum(balances(closed)),965000);
});
test('Cannot use funds in another account or break later account balance by editing/deleting',()=>{
 let s=setup();assert.throws(()=>changeTransaction(s,{...expense(1),account:'cash'}));
 s=changeTransaction(s,{type:'account_transfer',fromAccount:account,toAccount:'cash',amount:100000,date:day,note:''});
 const id=s.transactions.at(-1).id;
 s=changeTransaction(s,{...expense(50000),account:'cash'});
 assert.throws(()=>changeTransaction(s,null,id));assert.throws(()=>changeTransaction(s,{...s.transactions[1],amount:10000},id));
 assert.throws(()=>changeTransaction(s,{type:'account_transfer',fromAccount:account,toAccount:account,amount:1,date:day,note:''}));
});
test('Reconciliation adds explicit adjustment and does not inflate income or expenses',()=>{
 let s=reconcile(setup(),{account,actual:900000,date:day,note:'Kiểm tra thiếu'});
 assert.equal(balances(s).general,900000);assert.equal(accountBalances(s)[account],900000);
 assert.equal(report(s,'2025-03').income,1000000);assert.equal(report(s,'2025-03').expense,0);
 s=reconcile(s,{account,actual:1200000,date:day});assert.equal(accountBalances(s)[account],1200000);
 assert.equal(s.transactions.at(-1).type,'adjustment');assert.throws(()=>reconcile(s,{account,actual:-1,date:day}));
});
test('Backup reminder is initially visible with data, then after 7 days',()=>{
 const s=setup();assert.equal(backupStatus(s).due,true);assert.equal(backupStatus(initial()).due,false);
 s.settings.lastBackupAt='2025-03-01T00:00:00Z';assert.equal(backupStatus(s,new Date('2025-03-07T00:00:00Z')).due,false);
 assert.equal(backupStatus(s,new Date('2025-03-08T00:00:00Z')).due,true);
});
test('Amounts and dates are strict and timezone independent',()=>{
 assert.equal(statementAmount('1.234.567,00'),1234567);assert.equal(statementAmount('1,234,567.00','en'),1234567);
 assert.equal(statementAmount('(35.000)'),-35000);assert.equal(statementDate('2/3/2025 09:30'),'2025-03-02');
 assert.equal(statementDate(45717),'2025-03-01');
 for(const x of ['1,5','35.00','abc','9007199254740992'])assert.throws(()=>statementAmount(x));
 assert.throws(()=>statementDate('31/02/2025'));assert.throws(()=>statementDate('2099-01-01'));
});
test('Import preview marks repeated reference, invalid amounts and existing manual entries',()=>{
 const s=changeTransaction(setup(),expense(35000));
 const rows=previewStatement(s,[['01/03/2025','Cơm',35000,0,'A'],['02/03/2025','Cơm',35000,0,'A'],['31/02/2025','Sai ngày',1,0,'B']],map,account);
 assert.equal(rows[0].duplicate,'possible');assert.equal(rows[1].duplicate,'exact');assert.ok(rows[2].error);assert.equal(rows.filter(x=>x.selected).length,0);
});
test('Reimport and same-batch duplicates are blocked, manual coincidences require explicit override',()=>{
 const s=setup(),rows=previewStatement(s,[['01/03/2025','Cơm',35000,0,'A']],map,account);
 const n=importStatement(s,rows,account,defaults);assert.equal(accountBalances(n)[account],965000);
 const again=previewStatement(n,[['01/03/2025','Cơm',35000,0,'A']],map,account);assert.equal(again[0].duplicate,'exact');
 assert.throws(()=>importStatement(n,[{...again[0],selected:true,allowDuplicate:true}],account,defaults));
 const manual=changeTransaction(s,expense(35000));
 assert.throws(()=>importStatement(manual,rows,account,defaults));
 assert.equal(importStatement(manual,rows.map(r=>({...r,allowDuplicate:true})),account,defaults).transactions.length,3);
});
test('Import is atomic on insufficient balance, preserves input and filters locked dates',()=>{
 const s=setup(),before=JSON.stringify(s),rows=previewStatement(s,[['01/03/2025','A',35000,0,'1'],['02/03/2025','B',2000000,0,'2']],map,account);
 assert.throws(()=>importStatement(s,rows,account,defaults));assert.equal(JSON.stringify(s),before);
 const closed=closeMonth(s,'2025-03');assert.ok(previewStatement(closed,[['01/03/2025','A',35000,0,'1']],map,account)[0].error);
});
test('Imported internal transfer is recorded once across accounts and excluded from reports',()=>{
 const s=setup(),r=previewStatement(s,[['01/03/2025','Rút tiền',200000,0,'1']],map,account);r[0].counterpart='cash';
 const n=importStatement(s,r,account,defaults);
 assert.deepEqual(accountBalances(n),{[account]:800000,cash:200000});assert.equal(report(n,'2025-03').expense,0);
 const other=previewStatement(n,[['01/03/2025','Nhận tiền',0,200000,'OTHER']],map,'cash');assert.equal(other[0].duplicate,'possible');assert.equal(other[0].selected,false);
});
test('Import order can reverse newest-first entries within one day',()=>{
 const s=initial(),rows=previewStatement(s,[['01/03/2025','Cơm',35000,0,'1'],['01/03/2025','Lương',0,100000,'2']],map,account);
 assert.throws(()=>importStatement(s,rows,account,defaults));
 assert.equal(accountBalances(importStatement(s,rows,account,{...defaults,reverse:true}))[account],65000);
});
