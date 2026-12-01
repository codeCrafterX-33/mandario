import { redirect } from "next/navigation";

export default function ProfileAccessRedirect() {
  redirect("/profile");
}
