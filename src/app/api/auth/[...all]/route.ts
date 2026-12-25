import { getAuth } from "@/lib/accounts/auth";
import { accountsReady } from "@/lib/accounts/settings";

/** Google sign-in, handled by Better Auth. */
const handle = (request: Request) =>
  accountsReady()
    ? getAuth().handler(request)
    : Response.json({ message: "Sign-in is not set up." }, { status: 404 });

export { handle as GET, handle as POST };
