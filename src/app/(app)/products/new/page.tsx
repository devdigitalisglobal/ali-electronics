import { PackagePlus } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { ProductForm } from "../form";

export default function NewProduct() {
  return <div className="space-y-5"><PageHeader icon={<PackagePlus />} title="Add product" sub="Save it first, then add its quantity and supplier on the next page" /><ProductForm /></div>;
}
