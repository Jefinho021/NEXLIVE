package com.nexlive.app;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.util.Arrays;

/** Remux a saved MP4 into a short clip without decoding or re-encoding. */
final class NexReplay {
  private NexReplay(){}
  static boolean save(File source,File destination,long requestedEndMs) {
    MediaExtractor ex=new MediaExtractor();MediaMuxer mux=null;boolean started=false,ok=false;
    try{
      ex.setDataSource(source.getAbsolutePath());
      int count=ex.getTrackCount(),video=-1;
      int[] output=new int[count];Arrays.fill(output,-1);
      long duration=0;
      for(int i=0;i<count;i++){
        MediaFormat f=ex.getTrackFormat(i);String mime=f.getString(MediaFormat.KEY_MIME);
        if(mime!=null&&mime.startsWith("video/")&&video<0){video=i;if(f.containsKey(MediaFormat.KEY_DURATION))duration=f.getLong(MediaFormat.KEY_DURATION);}
      }
      if(video<0)throw new IOException("No video");
      long end=Math.min(requestedEndMs*1000,duration>0?duration:Long.MAX_VALUE);
      long begin=Math.max(0,end-15_000_000L);
      ex.selectTrack(video);ex.seekTo(begin,MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
      long anchor=ex.getSampleTime();
      if(anchor<0||anchor>=end)throw new IOException("No sync frame");
      ex.unselectTrack(video);
      mux=new MediaMuxer(destination.getAbsolutePath(),MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
      MediaFormat vf=ex.getTrackFormat(video);
      if(vf.containsKey(MediaFormat.KEY_ROTATION)){int rotation=vf.getInteger(MediaFormat.KEY_ROTATION);if(rotation==90||rotation==180||rotation==270)mux.setOrientationHint(rotation);}
      int max=256*1024;
      for(int i=0;i<count;i++){
        MediaFormat f=ex.getTrackFormat(i);String mime=f.getString(MediaFormat.KEY_MIME);
        if(i==video||(mime!=null&&mime.startsWith("audio/"))){
          output[i]=mux.addTrack(f);ex.selectTrack(i);
          if(f.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE))max=Math.max(max,f.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE));
        }
      }
      if(max>16*1024*1024)throw new IOException("Sample too large");
      ByteBuffer data=ByteBuffer.allocateDirect(Math.max(4*1024*1024,max));MediaCodec.BufferInfo info=new MediaCodec.BufferInfo();
      ex.seekTo(anchor,MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
      mux.start();started=true;int videoFrames=0;
      long[] last=new long[count];Arrays.fill(last,-1);
      while(true){
        int track=ex.getSampleTrackIndex();long time=ex.getSampleTime();
        if(track<0||time<0||time>end)break;
        if(time>=anchor&&output[track]>=0&&time-anchor>last[track]){
          data.clear();int size=ex.readSampleData(data,0);if(size<0)break;
          if(size>data.capacity())throw new IOException("Oversized sample");
          int flag=(ex.getSampleFlags()&MediaExtractor.SAMPLE_FLAG_SYNC)!=0?MediaCodec.BUFFER_FLAG_KEY_FRAME:0;
          if(track!=video||videoFrames>0||(flag&MediaCodec.BUFFER_FLAG_KEY_FRAME)!=0){
            info.set(0,size,time-anchor,flag);mux.writeSampleData(output[track],data,info);last[track]=time-anchor;if(track==video)videoFrames++;
          }
        }
        if(!ex.advance())break;
      }
      if(videoFrames<1)throw new IOException("Empty clip");
      mux.stop();started=false;ok=true;
    }catch(Exception ignored){}finally{
      if(mux!=null){if(started)try{mux.stop();}catch(Exception ignored){}try{mux.release();}catch(Exception ignored){}}
      try{ex.release();}catch(Exception ignored){}
      if(!ok)destination.delete();
    }
    return ok&&destination.isFile()&&destination.length()>0;
  }
}
