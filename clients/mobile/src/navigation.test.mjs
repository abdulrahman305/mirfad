import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNT, SITE, decideNavigation, badgeDestination } from './navigation.ts';

test('workspace, email login and ordinary routes remain in the app', () => {
  for (const url of [ACCOUNT,SITE+'/login',SITE+'/register',SITE+'/workspace/attendance?institutionId=fixture','about:blank'])
    assert.equal(decideNavigation(url),'internal');
});
test('Microsoft is reserved for a separate first-party browser flow', () => {
  assert.equal(decideNavigation(SITE+'/api/v1/auth/microsoft/start?mode=login'),'microsoft');
  assert.equal(decideNavigation('https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize'),'microsoft');
});
test('untrusted origins, ports, userinfo and non-HTTPS schemes are blocked', () => {
  for (const url of ['https://mirfad.me.example.invalid','https://mirfad.me:8443','https://user@mirfad.me','http://mirfad.me',
    'file:///test','javascript:void(0)','http://localhost','https://login.microsoftonline.com.example.invalid','https://mirfad.me\\@example.invalid'])
    assert.equal(decideNavigation(url),'blocked');
});
const tag = 'a'.repeat(32)+'.'+'B'.repeat(43);
test('a correctly shaped badge is preserved as a first-party URL fragment', () => {
  const url = SITE+'/attendance/scan#'+tag;
  assert.equal(badgeDestination(url),url);
});
test('malformed or foreign QR codes are rejected without loading a URL', () => {
  for (const url of [SITE+'/attendance/scan?x=1#'+tag,SITE+'/attendance/scan#abc',SITE+'/login#'+tag,
    'https://example.invalid/attendance/scan#'+tag,SITE+'/attendance/scan#'+tag+'#x','file:///test#'+tag])
    assert.equal(badgeDestination(url),null);
});

