import { auth } from "@/lib/auth/server";
import { isOpenFinanceOwner } from "@/lib/open-finance/access";
import { getMoreOverview } from "./actions";
import { MoreView } from "./_components/more-view";

export default async function MorePage() {
  const [{ data: session }, overview] = await Promise.all([
    auth.getSession(),
    getMoreOverview(),
  ]);

  return (
    <MoreView
      overview={overview}
      openFinanceEnabled={isOpenFinanceOwner(session?.user?.id)}
    />
  );
}
