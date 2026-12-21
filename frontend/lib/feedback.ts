import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";

import { API_ORIGIN } from "@/lib/api-urls";

// One shopper's rating from the feedback pop-up, from
// GET /api/v1/admin/feedback. customer is null for a guest.
export type AdminFeedback = {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  customer: { id: string; name: string; email: string } | null;
};

const feedbackUrl = `${API_ORIGIN}/api/v1/feedback`;

// Guests can send it too; a signed-in shopper's is linked to their account
export function useSendFeedback() {
  return useMutation({
    mutationFn: async (input: { rating: number; comment: string }) => {
      await axios.post(feedbackUrl, input, { withCredentials: true });
    },
  });
}

// Every piece of feedback, newest first
export function useAdminFeedback() {
  return useQuery({
    queryKey: ["admin", "feedback"],
    queryFn: async () => {
      const { data } = await axios.get<AdminFeedback[]>(
        `${API_ORIGIN}/api/v1/admin/feedback`,
        { withCredentials: true },
      );
      return data;
    },
    refetchOnWindowFocus: true,
  });
}
