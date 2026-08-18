import { useEffect, useRef, useState } from 'react';
import { Camera, X, RefreshCw, SwitchCamera } from 'lucide-react';
import { toast } from 'sonner';

interface CameraViewfinderProps {
  onCapture: (base64: string) => void;
  onClose: () => void;
}

export function CameraViewfinder({ onCapture, onClose }: CameraViewfinderProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  useEffect(() => {
    let currentStream: MediaStream | null = null;

    async function startCamera() {
      setIsReady(false);
      try {
        let mediaStream: MediaStream | null = null;
        try {
          // Tenta a câmera especificada (traseira por padrão)
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode },
            audio: false
          });
        } catch {
          // Fallback para qualquer câmera disponível (webcams de notebook, etc)
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
        }

        currentStream = mediaStream;
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch(() => {});
            setIsReady(true);
          };
        }
      } catch (err) {
        console.error("Erro ao acessar câmera:", err);
        toast.error("Não foi possível acessar a câmera do dispositivo.");
        onClose();
      }
    }

    startCamera();

    return () => {
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [facingMode]);

  const toggleCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'));
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (context && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const base64 = canvas.toDataURL('image/jpeg', 0.85);
      onCapture(base64);
      toast.success("Foto capturada!");
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-black/60 text-white absolute top-0 w-full z-10 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-bold">Câmera ao Vivo - Tirar Foto do Comprovante</span>
        </div>
        <button 
          onClick={onClose} 
          className="p-2 hover:bg-white/20 rounded-full transition-colors cursor-pointer text-white"
          title="Fechar Câmera"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Viewfinder Area */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden bg-zinc-950">
        {!isReady && (
          <div className="flex flex-col items-center gap-3 text-white/70">
            <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
            <p className="text-xs font-semibold">Iniciando fluxo da câmera...</p>
          </div>
        )}
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted
          className={`w-full h-full object-contain ${isReady ? 'opacity-100' : 'opacity-0'}`}
        />
        <canvas ref={canvasRef} className="hidden" />
      </div>

      {/* Control Bar */}
      <div className="p-6 bg-black flex items-center justify-around gap-6">
        <button 
          type="button"
          onClick={toggleCamera}
          className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
          title="Alternar Câmera"
        >
          <SwitchCamera className="w-6 h-6" />
        </button>
        
        <button 
          type="button"
          onClick={capturePhoto}
          disabled={!isReady}
          className="w-20 h-20 rounded-full bg-emerald-500 hover:bg-emerald-400 border-4 border-white/30 flex items-center justify-center active:scale-95 transition-all shadow-lg cursor-pointer disabled:opacity-50"
          title="Capturar Foto"
        >
          <div className="w-14 h-14 rounded-full border-2 border-white/80 bg-white/20" />
        </button>

        <button 
          type="button"
          onClick={onClose}
          className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all cursor-pointer"
          title="Cancelar"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}