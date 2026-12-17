package me.mirfad.mobile.preview;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Camera;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.view.Gravity;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.net.URI;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;

public class MainActivity extends Activity {
  static final String SITE = "https://mirfad.me";
  static final int GREEN = 0xff17483b, PAPER = 0xfffcfaf6;
  private LinearLayout root;
  private FrameLayout content;
  private WebView web;
  private SurfaceView preview;
  private Camera camera;
  private final AtomicBoolean decoding = new AtomicBoolean();
  private final ExecutorService decoder = Executors.newSingleThreadExecutor();
  private boolean scanning, active;
  private int scanGeneration;
  private long lastFrameMillis;
  private ValueCallback<Uri[]> chooser;
  private OnBackInvokedCallback platformBack;
  private final int CAM_PERMISSION=101, FILE=102;

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    root=new LinearLayout(this);
    root.setOrientation(LinearLayout.VERTICAL);
    root.setBackgroundColor(PAPER);
    root.setOnApplyWindowInsetsListener((v, insets)->{
      v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
        insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
      return insets;
    });
    TextView brand=new TextView(this);
    brand.setText("مِرفاد");
    brand.setTextSize(24);
    brand.setTextColor(GREEN);
    brand.setGravity(Gravity.RIGHT|Gravity.CENTER_VERTICAL);
    brand.setPadding(dp(16),0,dp(16),0);
    root.addView(brand,new LinearLayout.LayoutParams(-1,dp(52)));
    LinearLayout tools=new LinearLayout(this);
    tools.setOrientation(LinearLayout.HORIZONTAL);
    tools.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
    tools.addView(button("مساحة العمل",()->{stopScan();web.loadUrl(SITE+"/account");}),new LinearLayout.LayoutParams(0,dp(52),1));
    tools.addView(button("مسح الحضور",this::startScan),new LinearLayout.LayoutParams(0,dp(52),1));
    tools.addView(button("تحديث",()->{if(!scanning)web.reload();}),new LinearLayout.LayoutParams(0,dp(52),1));
    root.addView(tools);
    content=new FrameLayout(this);
    root.addView(content,new LinearLayout.LayoutParams(-1,0,1));
    setContentView(root);
    web=new WebView(this);
    WebSettings settings=web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setSupportMultipleWindows(false);
    settings.setJavaScriptCanOpenWindowsAutomatically(false);
    CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        String target=request.getUrl().toString();
        if(isMicrosoft(target)) {
          if(request.isForMainFrame()) promptMicrosoft();
          return true;
        }
        return !isMirfad(target);
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params) {
        if(chooser!=null)chooser.onReceiveValue(null);
        chooser=callback;
        try {startActivityForResult(params.createIntent(),FILE);}
        catch(Exception e){chooser=null;callback.onReceiveValue(null);}
        return true;
      }
    });
    content.addView(web,new FrameLayout.LayoutParams(-1,-1));
    web.loadUrl(SITE+"/account");
    if (Build.VERSION.SDK_INT >= 33) {
      platformBack = () -> { if (!handleBack()) finish(); };
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, platformBack);
    }
  }

  private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
  private Button button(String text,Runnable action){Button b=new Button(this);b.setText(text);b.setAllCaps(false);b.setTextColor(GREEN);b.setOnClickListener(v->action.run());return b;}
  private static URI parse(String value) {
    if(value==null||value.length()>4096||value.matches("(?s).*[\u0000-\u0020\\\\].*"))return null;
    try { URI u=new URI(value);return "https".equals(u.getScheme())&&u.getUserInfo()==null?u:null; }
    catch(Exception e){return null;}
  }
  private static boolean isMirfad(String value) {
    URI u=parse(value);
    return u!=null&&"mirfad.me".equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);
  }
  private static boolean isMicrosoft(String value) {
    URI u=parse(value);
    if(u==null)return false;
    String path=u.getPath();
    return (isMirfad(value)&&path!=null&&path.matches("/api/(v1/)?auth/microsoft/start/?"))
      ||("login.microsoftonline.com".equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443));
  }
  static String attendance(String raw){
    URI u=parse(raw);
    if(u==null||!isMirfad(raw)||!"/attendance/scan".equals(u.getRawPath())||u.getRawQuery()!=null)return null;
    String hash=u.getRawFragment();
    return hash!=null&&hash.matches("[0-9a-f]{32}\\.[A-Za-z0-9_-]{43}")?SITE+"/attendance/scan#"+hash:null;
  }
  private void message(String title,String body){
    if(!isFinishing())new AlertDialog.Builder(this).setTitle(title).setMessage(body).setPositiveButton("تم",null).show();
  }
  private void promptMicrosoft(){
    if(isFinishing())return;
    new AlertDialog.Builder(this).setTitle("دخول مايكروسوفت").setMessage("الدخول بحساب المدرسة يفتح في المتصفح. الجلسة ما تنتقل للتطبيق في هذه النسخة.")
      .setNegativeButton("إلغاء",null)
      .setPositiveButton("فتح مِرفاد",(d,w)->{
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(SITE+"/login")));}
        catch(Exception e){message("المتصفح غير متاح","افتح mirfad.me من متصفح جهازك.");}
      }).show();
  }

  private void startScan(){
    if(scanning){stopScan();return;}
    if(checkSelfPermission(Manifest.permission.CAMERA)!=PackageManager.PERMISSION_GRANTED){
      requestPermissions(new String[]{Manifest.permission.CAMERA},CAM_PERMISSION);
      return;
    }
    openScan();
  }
  @Override public void onRequestPermissionsResult(int n,String[] perms,int[] grants){
    super.onRequestPermissionsResult(n,perms,grants);
    if(n==CAM_PERMISSION){
      if(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED)openScan();
      else message("الكاميرا غير متاحة","تقدر تسمح بالكاميرا من إعدادات جهازك لمسح باركود الحضور.");
    }
  }
  private void openScan(){
    if(scanning||isFinishing())return;
    scanGeneration++;
    scanning=true;
    web.setVisibility(View.INVISIBLE);
    preview=new SurfaceView(this);
    preview.setContentDescription("وجّه الكاميرا لباركود الحضور");
    content.addView(preview,new FrameLayout.LayoutParams(-1,-1));
    preview.getHolder().addCallback(new SurfaceHolder.Callback(){
      public void surfaceCreated(SurfaceHolder h){attachCamera(h);}
      public void surfaceChanged(SurfaceHolder h,int f,int w,int height){if(camera==null)attachCamera(h);}
      public void surfaceDestroyed(SurfaceHolder h){releaseCamera();}
    });
  }
  private void attachCamera(SurfaceHolder holder){
    if(!active||!scanning||camera!=null)return;
    try{
      camera=Camera.open();
      Camera.Parameters p=camera.getParameters();
      if(p.getSupportedFocusModes().contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE)){
        p.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE); camera.setParameters(p);
      }
      int rotation=getWindowManager().getDefaultDisplay().getRotation();
      int degrees=rotation==1?90:rotation==2?180:rotation==3?270:0;
      Camera.CameraInfo info=new Camera.CameraInfo(); Camera.getCameraInfo(0,info);
      camera.setDisplayOrientation((info.orientation-degrees+360)%360);
      camera.setPreviewDisplay(holder);
      final Camera.Size s=camera.getParameters().getPreviewSize();
      final int width=s.width, height=s.height, generation=scanGeneration;
      camera.setPreviewCallback((data,source)->{
        long now=android.os.SystemClock.elapsedRealtime();
        if(!scanning||data==null||data.length<width*height||now-lastFrameMillis<220||!decoding.compareAndSet(false,true))return;
        lastFrameMillis=now;
        byte[] frame=Arrays.copyOf(data,width*height);
        decoder.execute(()->{
          try {
            PlanarYUVLuminanceSource image=new PlanarYUVLuminanceSource(frame,width,height,0,0,width,height,false);
            String found=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(image))).getText();
            runOnUiThread(()->{
              if(!scanning||generation!=scanGeneration)return;
              String url=attendance(found);
              stopScan();
              if(url==null) message("رمز غير صالح","امسح باركود الحضور الصادر من مِرفاد.");
              else web.loadUrl(url);
            });
          } catch(com.google.zxing.ReaderException expected) {
            // No QR in this frame.
          } finally {decoding.set(false);}
        });
      });
      camera.startPreview();
    } catch(Exception e){stopScan();message("تعذّر تشغيل الكاميرا","جرّب تفتحها مرة ثانية.");}
  }
  private void releaseCamera(){
    if(camera==null)return;
    try{camera.setPreviewCallback(null);camera.stopPreview();}
    catch(RuntimeException ignored){}finally{ camera.release();camera=null; }
  }
  private void stopScan() {
    if(!scanning)return;
    scanning=false;
    scanGeneration++;
    releaseCamera();
    if(preview!=null){content.removeView(preview);preview=null;}
    web.setVisibility(View.VISIBLE);
  }
  @Override protected void onResume(){super.onResume();active=true;if(scanning&&preview!=null&&preview.getHolder().getSurface().isValid())attachCamera(preview.getHolder());}
  @Override protected void onPause(){active=false;releaseCamera();super.onPause();}
  private boolean handleBack(){
    if(scanning){stopScan();return true;}
    if(web!=null&&web.canGoBack()){web.goBack();return true;}
    return false;
  }
  @Override public void onBackPressed(){if(!handleBack())super.onBackPressed();}
  @Override protected void onActivityResult(int req,int result,Intent data){
    super.onActivityResult(req,result,data);
    if(req==FILE&&chooser!=null){ValueCallback<Uri[]> cb=chooser;chooser=null;cb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));}
  }
  @Override protected void onDestroy(){if(Build.VERSION.SDK_INT>=33 && platformBack!=null)getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(platformBack);releaseCamera();decoder.shutdownNow();if(chooser!=null)chooser.onReceiveValue(null);if(web!=null){content.removeView(web);web.destroy();}super.onDestroy();}
}

