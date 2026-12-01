import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { permanentUrl, platePermanentUrl, linkBaseStatus } from "@/lib/admin/rules";
export function QrDialog({
  code,
  publicCode,
  physicalCode,
  onClose,
}: {
  code: string;
  publicCode: string;
  physicalCode?: string | null;
  onClose: () => void;
}) {
  const [image, setImage] = useState("");
  const url = physicalCode ? platePermanentUrl(physicalCode) : permanentUrl(publicCode);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, { width: 700, margin: 3, errorCorrectionLevel: "H" })
      .then((result) => {
        if (active) setImage(result);
      })
      .catch(() => toast.error("No se pudo generar el QR"));
    return () => {
      active = false;
    };
  }, [url]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>Código QR · {code}</DialogTitle>
        <DialogDescription>
          La misma URL permanente se imprime en el QR y se programa en el NFC.
        </DialogDescription>
        {!linkBaseStatus.ok && (
          <p
            role="alert"
            className="text-destructive text-xs border border-destructive/40 rounded-md p-3"
          >
            No se puede generar el QR de producción. {linkBaseStatus.reason}
          </p>
        )}
        {linkBaseStatus.ok && image && (
          <img
            src={image}
            alt={`Código QR para ${code}`}
            className="w-60 h-60 mx-auto rounded-md"
          />
        )}
        <p className="font-mono text-xs break-all bg-secondary p-3 rounded-md">{url}</p>
        <div className="flex flex-wrap gap-2 justify-end">
          <Button
            variant="outline"
            disabled={!linkBaseStatus.ok}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                toast.success("Enlace copiado");
              } catch {
                toast.error("No se pudo copiar el enlace");
              }
            }}
          >
            <Copy />
            Copiar enlace
          </Button>
          {linkBaseStatus.ok && image && (
            <Button asChild>
              <a href={image} download={`${code}.png`}>
                <Download />
                Descargar QR
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
