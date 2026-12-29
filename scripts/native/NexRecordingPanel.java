package com.nexlive.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.Display;
import android.view.ContextThemeWrapper;
import android.hardware.display.DisplayManager;
import android.util.Log;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;
import java.util.Locale;

/** A user-authorized, movable Android recording control panel. No global input hooks. */
final class NexRecordingPanel {
  private static final int PURPLE=0xff7540db, SURFACE=0xff171629, WHITE=0xfff7f7ff;
  private final NexCaptureService service;
  private final WindowManager windows;
  private final Context uiContext;
  private String lastError="";
  private final Handler main=new Handler(Looper.getMainLooper());
  private LinearLayout root, toolbar, extras;
  private WindowManager.LayoutParams params;
  private TextView clock, settings;
  private SeekBar volume;
  private Button pause, mic, camera, bongo, game, performance;
  private FrameLayout drawing;
  private boolean expanded=false, locked=false, closed=false;
  private volatile boolean shown=false;
  NexRecordingPanel(NexCaptureService service) { this(service,service); }
  NexRecordingPanel(Context context) { this(null,context); }
  private NexRecordingPanel(NexCaptureService service,Context context) {
    this.service=service;
    Context displayContext=context.getApplicationContext();
    if(Build.VERSION.SDK_INT>=30){
      Display display=context.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
      if(display==null)throw new IllegalStateException("Display indisponível");
      displayContext=displayContext.createDisplayContext(display).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,null);
    }
    windows=(WindowManager)displayContext.getSystemService(Context.WINDOW_SERVICE);
    uiContext=new ContextThemeWrapper(displayContext,android.R.style.Theme_Material_NoActionBar);
  }
  private int dp(float size){return (int)(size*uiContext.getResources().getDisplayMetrics().density+.5f);}
  private int screenW(){return Build.VERSION.SDK_INT>=30?windows.getCurrentWindowMetrics().getBounds().width():uiContext.getResources().getDisplayMetrics().widthPixels;}
  private int screenH(){return Build.VERSION.SDK_INT>=30?windows.getCurrentWindowMetrics().getBounds().height():uiContext.getResources().getDisplayMetrics().heightPixels;}
  String error(){return lastError;}
  private GradientDrawable bg(int color,int stroke,int radius){
    GradientDrawable shape=new GradientDrawable();shape.setColor(color);shape.setCornerRadius(dp(radius));shape.setStroke(dp(1),stroke);return shape;
  }
  private TextView text(String content,int sp){TextView t=new TextView(uiContext);t.setText(content);t.setTextColor(WHITE);t.setTextSize(sp);t.setGravity(Gravity.CENTER);return t;}
  private Button button(String content,int color,Runnable action){
    Button b=new Button(uiContext);b.setText(content);b.setTextColor(WHITE);b.setTextSize(13);b.setAllCaps(false);b.setPadding(dp(4),dp(5),dp(4),dp(5));b.setMinWidth(dp(0));b.setMinimumWidth(0);b.setMinHeight(dp(42));b.setMinimumHeight(dp(42));
    b.setBackground(bg(color,0xff554476,10));b.setOnClickListener(v->{try{action.run();}catch(Exception e){toast("Não foi possível executar esta opção.");}});return b;
  }
  private LinearLayout row(){LinearLayout r=new LinearLayout(uiContext);r.setOrientation(LinearLayout.HORIZONTAL);r.setGravity(Gravity.CENTER_VERTICAL);return r;}
  private void cell(LinearLayout row,View child,float weight){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,dp(48),weight);p.setMargins(dp(2),dp(2),dp(2),dp(2));row.addView(child,p);}
  private WindowManager.LayoutParams windowParams(int width,int height){
    WindowManager.LayoutParams p=new WindowManager.LayoutParams(width,height,Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
    p.gravity=Gravity.TOP|Gravity.LEFT;return p;
  }
  private void toast(String info){Toast.makeText(uiContext,info,Toast.LENGTH_SHORT).show();}
  private TextView bubble;
  private android.widget.ScrollView sheet;
  private LinearLayout confirm;
  private int anchorX,anchorY;
  private boolean anchored;
  private final Runnable cancelStop=()->{if(confirm!=null)confirm.setVisibility(View.GONE);};
  private void restoreAnchor(){
    boolean wide=screenW()>screenH();
    android.content.SharedPreferences prefs=uiContext.getSharedPreferences("nex_panel",0);
    anchorX=Math.round(prefs.getFloat(wide?"xL":"xP",.96f)*Math.max(0,screenW()-dp(52)));
    anchorY=Math.round(prefs.getFloat(wide?"yL":"yP",.22f)*Math.max(0,screenH()-dp(52)));
    anchored=true;
  }
  private void remember(){
    boolean wide=screenW()>screenH();
    uiContext.getSharedPreferences("nex_panel",0).edit()
      .putFloat(wide?"xL":"xP",anchorX/(float)Math.max(1,screenW()-dp(52)))
      .putFloat(wide?"yL":"yP",anchorY/(float)Math.max(1,screenH()-dp(52))).apply();
  }
  private void collapse(){
    expanded=false;main.removeCallbacks(tick);main.removeCallbacks(cancelStop);cancelStop.run();updateSize();
  }
  private void toggle(){
    if(expanded){collapse();return;}
    expanded=true;updateSize();sheet.scrollTo(0,0);refresh();if(service!=null){main.removeCallbacks(tick);main.postDelayed(tick,1000);}
  }
  private void build(){
    root=new LinearLayout(uiContext);root.setOrientation(LinearLayout.VERTICAL);
    bubble=text("N",23);bubble.setTypeface(Typeface.DEFAULT,Typeface.BOLD_ITALIC);
    bubble.setContentDescription("Abrir controles da gravação");
    bubble.setBackground(bg(PURPLE,0xff60e8ff,26));
    bubble.setOnClickListener(v->toggle());
    bubble.setOnTouchListener(new View.OnTouchListener(){
      float x,y;int ox,oy;boolean moved;
      final int slop=android.view.ViewConfiguration.get(uiContext).getScaledTouchSlop();
      public boolean onTouch(View v,MotionEvent e){
        switch(e.getActionMasked()){
          case MotionEvent.ACTION_DOWN:
            x=e.getRawX();y=e.getRawY();ox=anchorX;oy=anchorY;moved=false;return true;
          case MotionEvent.ACTION_MOVE:
            int dx=Math.round(e.getRawX()-x),dy=Math.round(e.getRawY()-y);
            if(!moved&&Math.hypot(dx,dy)>slop)moved=true;
            if(moved&&!locked&&!expanded){anchorX=ox+dx;anchorY=oy+dy;clamp();}
            return true;
          case MotionEvent.ACTION_UP:
            if(!moved)v.performClick();else if(!locked&&!expanded)remember();
            return true;
          default:return true;
        }
      }
    });
    root.addView(bubble,new LinearLayout.LayoutParams(dp(52),dp(52)));
    sheet=new android.widget.ScrollView(uiContext);
    extras=new LinearLayout(uiContext);extras.setOrientation(LinearLayout.VERTICAL);
    extras.setPadding(dp(8),dp(6),dp(8),dp(8));extras.setBackground(bg(0xfa111125,0xff8857ef,18));
    sheet.addView(extras);root.addView(sheet);sheet.setVisibility(View.GONE);
    toolbar=row();extras.addView(toolbar);
    clock=text(service==null?"Teste · sem gravação":"REC 00:00",14);
    clock.setTypeface(Typeface.DEFAULT,Typeface.BOLD);cell(toolbar,clock,2);
    cell(toolbar,button(service==null?"Fechar":"Recolher",SURFACE,service==null?this::close:this::collapse),1);
    if(service==null){
      extras.addView(text("Arraste a bolinha para mudar de lugar.",13));
      cellPreview();return;
    }
    LinearLayout r=row();extras.addView(r);
    pause=button("Pausar",PURPLE,()->{service.panelPause();refresh();});cell(r,pause,1);
    cell(r,button("Finalizar",0xffbc2849,()->{
      confirm.setVisibility(View.VISIBLE);main.removeCallbacks(cancelStop);main.postDelayed(cancelStop,6000);
    }),1);
    confirm=row();extras.addView(confirm);confirm.setVisibility(View.GONE);
    cell(confirm,button("Cancelar",SURFACE,cancelStop),1);
    cell(confirm,button("Salvar e parar",0xffbc2849,()->{cancelStop.run();service.panelStop();}),1);
    r=row();extras.addView(r);
    mic=button("Mic",SURFACE,()->{service.panelMuteMic();refresh();});cell(r,mic,1);
    game=button("Áudio jogo",SURFACE,()->{service.panelMuteGame();refresh();});cell(r,game,1);
    camera=button("Facecam",SURFACE,()->{service.panelCamera();refresh();});cell(r,camera,1);
    r=row();extras.addView(r);
    cell(r,button("Print",SURFACE,()->{collapse();service.panelScreenshot();}),1);
    cell(r,button("Desenhar",SURFACE,()->{collapse();draw();}),1);
    cell(r,button("Replay 15s",SURFACE,()->{collapse();service.panelReplay();}),1);
    r=row();extras.addView(r);
    bongo=button("Bongo",SURFACE,()->{service.panelBongo();refresh();});cell(r,bongo,1);
    performance=button("Modo leve",SURFACE,()->{service.panelPerformance();closeDrawing();collapse();refresh();});cell(r,performance,1);
    Button lock=button(locked?"Desbloquear":"Bloquear",SURFACE,()->{});
    lock.setOnClickListener(v->{locked=!locked;lock.setText(locked?"Desbloquear":"Bloquear");});
    cell(r,lock,1);
    r=row();extras.addView(r);
    cell(r,button("Ocultar",SURFACE,()->{service.panelHiddenByUser();hide();toast("Reabra pela notificação ou em Gravação.");}),1);
    cell(r,button("Configurações",SURFACE,()->{collapse();service.panelOpenApp();}),1);
    r=row();extras.addView(r);
    TextView gameLabel=text("Volume jogo",11);cell(r,gameLabel,1.15f);
    volume=new SeekBar(uiContext);volume.setMax(100);volume.setProgress(service.panelGame());volume.setContentDescription("Volume do áudio interno");volume.setEnabled(service.panelHasGame());
    volume.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
      public void onProgressChanged(SeekBar bar,int value,boolean fromUser){if(fromUser)service.panelSetGame(value);}
      public void onStartTrackingTouch(SeekBar bar){}
      public void onStopTrackingTouch(SeekBar bar){refresh();}
    });cell(r,volume,2);
    settings=text(service.panelQuality(),11);extras.addView(settings);
  }
  private void cellPreview(){
    LinearLayout r=row();extras.addView(r);
    cell(r,button("Voltar à bolinha",PURPLE,this::collapse),1);
  }
  boolean show(){
    if(closed){lastError="Painel encerrado";return false;}
    if(shown)return true;
    if(!Settings.canDrawOverlays(uiContext)){lastError="Sobreposição não autorizada";return false;}
    if(windows==null){lastError="Gerenciador de janelas indisponível";return false;}
    try{
      if(root==null)build();
      if(!anchored)restoreAnchor();
      if(params==null){params=windowParams(width(),WindowManager.LayoutParams.WRAP_CONTENT);}
      expanded=false;updateSize();
      windows.addView(root,params);shown=true;lastError="";root.post(this::clamp);
      if(service==null){main.postDelayed(this::close,15000);}
      else{refresh();main.removeCallbacks(tick);}
      return true;
    }catch(Exception e){
      lastError="Android não abriu a janela ("+e.getClass().getSimpleName()+")";
      Log.w("NexRecordingPanel",lastError,e);
      if(root!=null)try{windows.removeViewImmediate(root);}catch(Exception ignored){}
      root=null;shown=false;return false;
    }
  }
  private int width(){return expanded?Math.max(dp(52),Math.min(screenW()-dp(16),dp(360))):dp(52);}
  private void updateSize(){
    if(root==null||params==null)return;
    params.width=width();
    int available=Math.max(dp(48),screenH()-dp(122));
    params.height=dp(52)+(expanded?Math.min(dp(service==null?138:378),available):0);
    sheet.setVisibility(expanded?View.VISIBLE:View.GONE);
    sheet.setLayoutParams(new LinearLayout.LayoutParams(-1,params.height-dp(52)));
    LinearLayout.LayoutParams pos=(LinearLayout.LayoutParams)bubble.getLayoutParams();
    pos.gravity=anchorX>screenW()/2-dp(26)?Gravity.RIGHT:Gravity.LEFT;
    bubble.setLayoutParams(pos);
    bubble.setContentDescription(expanded?"Recolher controles":"Abrir controles da gravação");
    bubble.setText(expanded?"×":service!=null&&service.panelPaused()?"Ⅱ":"N");
    clamp();
  }
  private void clamp(){
    int w=screenW(),h=screenH();
    anchorX=Math.max(dp(4),Math.min(anchorX,w-dp(56)));
    anchorY=Math.max(dp(28),Math.min(anchorY,h-dp(100)));
    params.x=Math.max(0,Math.min(anchorX>w/2-dp(26)?anchorX+dp(52)-params.width:anchorX,w-params.width));
    params.y=Math.max(dp(24),Math.min(anchorY,h-dp(46)-params.height));
    if(shown)try{windows.updateViewLayout(root,params);}catch(Exception ignored){}
  }
  void configurationChanged(){boolean was=shown;hide();root=null;params=null;anchored=false;if(was)show();}
  void recover(){
    if(closed)return;
    if(shown)hide();
    anchored=true;anchorX=dp(12);anchorY=dp(64);
    locked=false;root=null;params=null;
  }
  boolean visible(){return shown;}
  void hide(){
    closeDrawing();main.removeCallbacks(cancelStop);cancelStop.run();main.removeCallbacks(tick);if(shown)try{windows.removeView(root);}catch(Exception ignored){}shown=false;if(service!=null)service.panelNotificationChanged();
  }
  void close(){closed=true;hide();main.removeCallbacksAndMessages(null);root=null;}
  void refresh(){
    if(root==null||closed||service==null||!shown)return;long sec=service.panelElapsed()/1000;
    boolean paused=service.panelPaused();
    if(!expanded){
      bubble.setContentDescription(paused?"Gravação pausada. Abrir controles":"Gravando. Abrir controles");
      String label=paused?"Ⅱ":"N";
      if(!label.contentEquals(bubble.getText()))bubble.setText(label);
      return;
    }
    clock.setTextColor(paused?0xffffd16c:0xff62e4ff);
    clock.setText(String.format(Locale.US,"%s %02d:%02d:%02d",paused?"PAUSA":"REC",sec/3600,(sec/60)%60,sec%60));
    pause.setText(service.panelPaused()?"Retomar":"Pausar");pause.setEnabled(service.panelCanPause());
    mic.setText(service.panelMic()==0?"Mic OFF":"Mic ON");mic.setEnabled(service.panelHasMic());
    game.setText(service.panelGame()==0?"Jogo OFF":"Jogo "+service.panelGame()+"%");game.setEnabled(service.panelHasGame());if(volume!=null&&!volume.isPressed())volume.setProgress(service.panelGame());
    camera.setText(service.panelCameraOn()?"Facecam ON":"Facecam");camera.setEnabled(service.panelCameraAllowed());
    bongo.setText(service.panelBongoOn()?"Bongo ON":"Bongo");
    performance.setText(service.panelPerformanceOn()?"Leve ON":"Modo leve");
  }
  private final Runnable tick=new Runnable(){public void run(){if(shown&&!closed&&expanded){refresh();main.postDelayed(this,1000);}}};
  private void draw(){
    if(closed||drawing!=null)return;
    try{
      // This mode intentionally receives touches instead of the game, until the user exits it.
      drawing=new FrameLayout(uiContext);
      Ink ink=new Ink(uiContext);drawing.addView(ink,new FrameLayout.LayoutParams(-1,-1));
      LinearLayout actions=row();actions.setBackgroundColor(0xe6171629);
      cell(actions,button("Limpar",SURFACE,ink::clear),1);
      cell(actions,button("Fechar desenho",PURPLE,this::closeDrawing),1);
      FrameLayout.LayoutParams top=new FrameLayout.LayoutParams(dp(260),dp(54),Gravity.TOP|Gravity.CENTER_HORIZONTAL);top.topMargin=dp(32);drawing.addView(actions,top);
      windows.addView(drawing,windowParams(-1,-1));
    }catch(Exception e){drawing=null;toast("Desenho indisponível.");}
  }
  void closeDrawing(){if(drawing!=null){try{windows.removeView(drawing);}catch(Exception ignored){}drawing=null;}}
  private static final class Ink extends View {
    private final Path path=new Path();private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);private int points;
    Ink(Context context){super(context);paint.setColor(0xffd946ef);paint.setStyle(Paint.Style.STROKE);paint.setStrokeCap(Paint.Cap.ROUND);paint.setStrokeJoin(Paint.Join.ROUND);paint.setStrokeWidth(6*getResources().getDisplayMetrics().density);setBackgroundColor(Color.TRANSPARENT);}
    void clear(){path.reset();points=0;invalidate();}
    @Override protected void onDraw(Canvas canvas){super.onDraw(canvas);canvas.drawPath(path,paint);}
    @Override public boolean onTouchEvent(MotionEvent e){
      if(points>=12000)clear();
      if(e.getAction()==MotionEvent.ACTION_DOWN){path.moveTo(e.getX(),e.getY());points++;}
      else if(e.getAction()==MotionEvent.ACTION_MOVE){path.lineTo(e.getX(),e.getY());points++;}else if(e.getAction()!=MotionEvent.ACTION_UP)return true;
      invalidate();return true;
    }
  }
}
