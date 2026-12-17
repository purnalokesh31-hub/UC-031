import test from "node:test";
import assert from "node:assert/strict";
import { quantityIssue, seasonTotals, validActivity } from "./farmActivity.js";
import { emptyWorkspace, parseWorkspace } from "./workspaceBackup.js";
const field = {id:"east", name:"East", area:2, areaUnit:"ha"};
const row = {id:"purchase-1", fieldId:"east", season:"Kharif", date:"2026-06-10", recorded:"2026-06-11T10:30:00Z",
 kind:"purchase", note:"Receipt", basis:"measured", product:"Urea", quantity:50, photo:""};
test("farm entries round trip through existing backups", () => {
  const backup = {...emptyWorkspace(),fields:[field],activities:[row]};
  assert.deepEqual(parseWorkspace(JSON.stringify(backup)).activities,[row]);
  assert.throws(()=>parseWorkspace(JSON.stringify({...backup,fields:[]})));
});
test("register rejects impossible dates, unsafe photo types and absent prices", () => {
  for(const change of [{date:"2026-02-30"},{photo:"data:text/html;base64,YQ=="},{kind:"expense",quantity:null},{quantity:-1}])
    assert.equal(validActivity({...row,...change}),false);
});
test("fertilizer stock uses matching grades and cash totals stay separate", () => {
  const totals = seasonTotals([row,{...row,kind:"usage",quantity:20,product:" UREA "},{...row,kind:"income",quantity:900},{...row,kind:"expense",quantity:75}]);
  assert.equal(totals.stock.get("urea"),30); assert.equal(totals.income,900); assert.equal(totals.expense,75);
});

test("irrigation records distinguish a missing reading from a measured zero", () => {
  const irrigation = {...row, kind:"water", quantity:null};
  assert.equal(quantityIssue(irrigation), "missing");
  assert.equal(quantityIssue({...irrigation,basis:"estimated"}), "missing");
  assert.equal(quantityIssue({...irrigation,basis:"unknown"}), null);
  assert.equal(quantityIssue({...irrigation,quantity:0}), null);
});
