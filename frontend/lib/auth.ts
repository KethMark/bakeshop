import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { API_ORIGIN } from "./api-urls";

export const { signIn, signUp, useSession, signOut } = createAuthClient({
  baseURL: API_ORIGIN,
  fetchOptions: { credentials: "include" },
  plugins: [
    inferAdditionalFields({
      user: {
        role: { type: "string", required: false, input: false },
      },
    }),
  ],
});
