import { redirect } from "next/navigation";

// Boards were removed (founder, Nov 30): LIMITLINE rewards quests and posts, not rankings.
// Old links land on My quests.
export default function BoardPage() {
  redirect("/quests");
}
