"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImageUploader } from "@/components/image-uploader";
import { updateBusinessDniAction } from "../../actions";

export function DniUpload({
  businessId,
  currentUrl,
}: {
  businessId: string;
  currentUrl: string | null;
}) {
  const router = useRouter();
  const [, start] = useTransition();

  const handleChange = (url: string | null) => {
    if (!url) return;
    start(async () => {
      const r = await updateBusinessDniAction(businessId, url);
      if ("error" in r && r.error) {
        toast.error(r.error);
      } else {
        toast.success("DNI actualizado.");
        router.refresh();
      }
    });
  };

  return (
    <ImageUploader
      bucket="documents"
      folder={`admin/business-dni/${businessId}`}
      value={currentUrl && currentUrl !== "pendiente-subir-dni" ? currentUrl : null}
      onChange={handleChange}
      label="DNI del responsable"
      aspect="wide"
    />
  );
}
