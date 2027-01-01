import { PackagePlus } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { ProductForm } from "../form";

export default async function NewProduct() {
  const { profile } = await requireProfile(["admin", "manager"]);
  return <div className="space-y-5"><PageHeader icon={<PackagePlus />} title="Add product" sub={profile.role === "admin" ? "Save it first, then add its quantity and supplier on the next page" : "Save its details and prices. The admin adds the stock."} /><ProductForm /></div>;
}
