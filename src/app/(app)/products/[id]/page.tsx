import { Package } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { ProductForm } from "../form";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  return <div className="space-y-5"><PageHeader icon={<Package />} title="Edit product" /><ProductForm id={(await params).id} /></div>;
}
