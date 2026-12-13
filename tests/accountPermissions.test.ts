import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {canManageAdministratorAccounts,accountRoleLabel} from '../src/utils/accountPermissions';
import {permissions} from '../server/access';
import {PinBulkAccounts} from '../src/components/PinBulkAccounts';

test('privileged account controls require both an admin role and trusted Super Admin authority',()=>{
  assert.equal(canManageAdministratorAccounts({role:'admin',isSuperAdmin:true}),true);
  for(const user of [{role:'admin'},{role:'admin',isSuperAdmin:false},{role:'guru',isSuperAdmin:true},{role:'wali_kelas',isSuperAdmin:true}])assert.equal(canManageAdministratorAccounts(user),false);
  assert.equal(accountRoleLabel({role:'admin',isSuperAdmin:true}),'Super Admin');
  assert.equal(accountRoleLabel({role:'admin'}),'Administrator · Cakupan belum ditetapkan');
  assert.equal(permissions({name:'Operator',role:'admin'}).user.isSuperAdmin,false);
  assert.equal(permissions({name:'Pemilik',role:'admin',isSuperAdmin:true}).user.isSuperAdmin,true);
  assert.equal(permissions({name:'Guru',role:'guru',isSuperAdmin:true}).user.isSuperAdmin,false);
});

test('bulk staff controls direct core administrator setup to individual scope assignment',()=>{
  const props={adminCount:1,maxAdmins:3,onCreated:async()=>{}};
  const regular=renderToStaticMarkup(React.createElement(PinBulkAccounts,{...props,canManageAdministrators:false}));
  const owner=renderToStaticMarkup(React.createElement(PinBulkAccounts,{...props,canManageAdministrators:true}));
  assert.equal(regular.includes('<option value="admin">'),false);
  assert.equal(owner.includes('<option value="admin">'),false);
  assert.equal(regular.includes('Semua guru &amp; wali kelas'),false);assert.ok(regular.includes('khusus Super Admin'));assert.ok(owner.includes('Semua guru &amp; wali kelas'));
});
