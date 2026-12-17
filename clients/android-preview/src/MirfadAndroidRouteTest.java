package me.mirfad.mobile.preview;
public class MirfadAndroidRouteTest {
 public static void main(String[] args){
  String token=String.join("",java.util.Collections.nCopies(32,"a"))+"."+String.join("",java.util.Collections.nCopies(43,"b"));
  String good="https://mirfad.me/attendance/scan#"+token;
  if(!good.equals(MainActivity.attendance(good)))throw new AssertionError("valid badge");
  for(String bad:new String[]{"https://else.invalid/attendance/scan#"+token,"http://mirfad.me/attendance/scan#"+token,"https://mirfad.me/attendance/scan?x=1#"+token,"https://mirfad.me/attendance/scan#abc","file:///test#"+token})
    if(MainActivity.attendance(bad)!=null)throw new AssertionError("rejected badge");
  System.out.println("Six QR checks passed");
 }
}
