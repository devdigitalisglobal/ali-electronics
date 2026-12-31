import { PageHeader } from "@/components/ui";
import { ProductForm } from "../form";

export default function NewProduct() {
  return <div className="space-y-5"><PageHeader title="Add product" /><ProductForm /></div>;
}
