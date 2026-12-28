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
  private boolean expanded=false, locked=false, closed=false, shown=false;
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
    Button b=new Button(uiContext);b.setText(content);b.setTextColor(WHITE);b.setTextSize(11);b.setAllCaps(false);b.setPadding(dp(4),dp(5),dp(4),dp(5));b.setMinWidth(dp(0));b.setMinimumWidth(0);b.setMinHeight(dp(42));b.setMinimumHeight(dp(42));
    b.setBackground(bg(color,0xff554476,10));b.setOnClickListener(v->{try{action.run();}catch(Exception e){toast("Não foi possível executar esta opção.");}});return b;
  }
  private LinearLayout row(){LinearLayout r=new LinearLayout(uiContext);r.setOrientation(LinearLayout.HORIZONTAL);r.setGravity(Gravity.CENTER_VERTICAL);return r;}
  private void cell(LinearLayout row,View child,float weight){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,dp(44),weight);p.setMargins(dp(2),dp(2),dp(2),dp(2));row.addView(child,p);}
  private WindowManager.LayoutParams windowParams(int width,int height){
    WindowManager.LayoutParams p=new WindowManager.LayoutParams(width,height,Build.VERSION.SDK_INT>=26?WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY:WindowManager.LayoutParams.TYPE_PHONE,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
    p.gravity=Gravity.TOP|Gravity.LEFT;return p;
  }
  private void toast(String info){Toast.makeText(uiContext,info,Toast.LENGTH_SHORT).show();}
  private void build(){
    root=new LinearLayout(uiContext);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(7),dp(6),dp(7),dp(6));root.setBackground(bg(0xf5161426,0xff9866ef,16));
    toolbar=row();root.addView(toolbar);
    TextView grip=text("⠿",19);grip.setContentDescription("Arrastar painel");cell(toolbar,grip,.45f);grip.setOnTouchListener(new View.OnTouchListener(){
      float startX,startY;int originalX,originalY;
      public boolean onTouch(View v,MotionEvent e){
        if(locked){if(e.getAction()==MotionEvent.ACTION_UP)toast("Posição bloqueada. Desbloqueie no menu.");return true;}
        if(e.getAction()==MotionEvent.ACTION_DOWN){startX=e.getRawX();startY=e.getRawY();originalX=params.x;originalY=params.y;return true;}
        if(e.getAction()==MotionEvent.ACTION_MOVE){params.x=originalX+(int)(e.getRawX()-startX);params.y=originalY+(int)(e.getRawY()-startY);clamp();return true;}
        return true;
      }
    });
    clock=text("REC 00:00",12);clock.setTypeface(Typeface.DEFAULT,Typeface.BOLD);cell(toolbar,clock,1.35f);
    pause=button("Pausar",PURPLE,()->{service.panelPause();refresh();});cell(toolbar,pause,1.05f);
    cell(toolbar,button("Finalizar",0xffc63252,()->service.panelStop()),1.1f);
    cell(toolbar,button("⋯",SURFACE,()->{expanded=!expanded;updateSize();}),.5f);
    extras=new LinearLayout(uiContext);extras.setOrientation(LinearLayout.VERTICAL);root.addView(extras);
    boolean wide=screenW()>screenH();
    LinearLayout r=row();extras.addView(r);
    mic=button("Mic",SURFACE,()->{service.panelMuteMic();refresh();});cell(r,mic,1);
    game=button("Áudio jogo",SURFACE,()->{service.panelMuteGame();refresh();});cell(r,game,1);
    camera=button("Facecam",SURFACE,()->{service.panelCamera();refresh();});cell(r,camera,1);
    if(!wide){r=row();extras.addView(r);}
    cell(r,button("Print",SURFACE,()->service.panelScreenshot()),1);
    cell(r,button("Desenhar",SURFACE,this::draw),1);
    cell(r,button("Replay 15s",SURFACE,()->service.panelReplay()),1);
    r=row();extras.addView(r);
    bongo=button("Bongo",SURFACE,()->{service.panelBongo();refresh();});cell(r,bongo,1);
    performance=button("Desempenho",SURFACE,()->{service.panelPerformance();expanded=false;closeDrawing();updateSize();refresh();});
    cell(r,performance,1.3f);
    final Button[] lock=new Button[1];lock[0]=button(locked?"Desbloquear":"Bloquear",SURFACE,()->{locked=!locked;lock[0].setText(locked?"Desbloquear":"Bloquear");});cell(r,lock[0],1.2f);
    if(!wide){r=row();extras.addView(r);}
    cell(r,button("Ocultar",SURFACE,()->{service.panelHiddenByUser();hide();toast("Reabra o painel pela notificação do NEXLIVE.");}),1);
    cell(r,button("Configurações",SURFACE,()->{toast("Qualidade, FPS e bitrate são configurados antes da próxima gravação.");service.panelOpenApp();}),1.5f);
    r=row();extras.addView(r);
    TextView gameLabel=text("Volume jogo",11);cell(r,gameLabel,1.15f);
    volume=new SeekBar(uiContext);volume.setMax(100);volume.setProgress(service.panelGame());volume.setContentDescription("Volume do áudio interno");volume.setEnabled(service.panelHasGame());
    volume.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
      public void onProgressChanged(SeekBar bar,int value,boolean fromUser){if(fromUser)service.panelSetGame(value);}
      public void onStartTrackingTouch(SeekBar bar){}
      public void onStopTrackingTouch(SeekBar bar){refresh();}
    });cell(r,volume,2);
    settings=text(service.panelQuality(),11);extras.addView(settings);
    extras.setVisibility(expanded?View.VISIBLE:View.GONE);
  }
  private void buildPreview(){
    root=new LinearLayout(uiContext);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(8),dp(6),dp(8),dp(6));root.setBackground(bg(0xf5161426,0xff9866ef,16));
    LinearLayout r=row();root.addView(r);
    TextView title=text("NEXLIVE · Teste do painel",13);cell(r,title,2);
    cell(r,button("Fechar",PURPLE,this::close),1);
    TextView hint=text("Janela de teste · sem gravação",11);root.addView(hint);
  }
  boolean show(){
    if(closed){lastError="Painel encerrado";return false;}
    if(shown)return true;
    if(!Settings.canDrawOverlays(uiContext)){lastError="Sobreposição não autorizada";return false;}
    if(windows==null){lastError="Gerenciador de janelas indisponível";return false;}
    try{
      if(root==null){if(service==null)buildPreview();else build();}
      if(params==null){params=windowParams(width(),WindowManager.LayoutParams.WRAP_CONTENT);params.x=dp(8);params.y=dp(56);}
      params.width=width();
      windows.addView(root,params);shown=true;lastError="";root.post(this::clamp);
      if(service==null){main.postDelayed(this::close,15000);}
      else{refresh();main.removeCallbacks(tick);main.postDelayed(tick,1000);}
      return true;
    }catch(Exception e){
      lastError="Android não abriu a janela ("+e.getClass().getSimpleName()+")";
      Log.w("NexRecordingPanel",lastError,e);
      if(root!=null)try{windows.removeViewImmediate(root);}catch(Exception ignored){}
      root=null;shown=false;return false;
    }
  }
  private int width(){return Math.max(1,Math.min(screenW()-dp(12),dp(expanded?(screenW()>screenH()?720:560):420)));}
  private void updateSize(){
    if(root==null)return;extras.setVisibility(expanded?View.VISIBLE:View.GONE);
    if(shown){params.width=width();try{windows.updateViewLayout(root,params);root.post(this::clamp);}catch(Exception ignored){}}
  }
  private void clamp(){
    if(!shown)return;params.x=Math.max(0,Math.min(params.x,screenW()-params.width));params.y=Math.max(0,Math.min(params.y,screenH()-Math.max(dp(56),root.getHeight())));
    try{windows.updateViewLayout(root,params);}catch(Exception ignored){}
  }
  void configurationChanged(){closeDrawing();boolean was=shown;if(was)hide();root=null;params=null;if(was)show();}
  boolean visible(){return shown;}
  void hide(){
    closeDrawing();main.removeCallbacks(tick);if(shown)try{windows.removeView(root);}catch(Exception ignored){}shown=false;if(service!=null)service.panelNotificationChanged();
  }
  void close(){closed=true;hide();main.removeCallbacksAndMessages(null);root=null;}
  void refresh(){
    if(root==null||closed||service==null)return;long sec=service.panelElapsed()/1000;
    clock.setText(String.format(Locale.US,"%s %02d:%02d",service.panelPaused()?"PAUSA":"REC",sec/60,sec%60));
    pause.setText(service.panelPaused()?"Retomar":"Pausar");pause.setEnabled(service.panelCanPause());
    mic.setText(service.panelMic()==0?"Mic OFF":"Mic ON");mic.setEnabled(service.panelHasMic());
    game.setText(service.panelGame()==0?"Jogo OFF":"Jogo "+service.panelGame()+"%");game.setEnabled(service.panelHasGame());if(volume!=null&&!volume.isPressed())volume.setProgress(service.panelGame());
    camera.setText(service.panelCameraOn()?"Facecam ON":"Facecam");camera.setEnabled(service.panelCameraAllowed());
    bongo.setText(service.panelBongoOn()?"Bongo ON":"Bongo");
    performance.setText(service.panelPerformanceOn()?"Leve ON":"Desempenho");
  }
  private final Runnable tick=new Runnable(){public void run(){if(shown&&!closed){refresh();main.postDelayed(this,1000);}}};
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
