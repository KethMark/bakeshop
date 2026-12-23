import "dotenv/config";
import express, { type Express } from "express";
import { productRouter } from "./routers/product.router.js";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./services/auth.js";
import { postLoginRouter } from "./routers/post-login.router.js";
import { cartRouter } from "./routers/cart.router.js";
import { addressRouter } from "./routers/address.router.js";
import { orderRouter } from "./routers/order.router.js";
import { reviewRouter } from "./routers/review.router.js"; 
import { adminOrderRouter } from "./routers/admin-order.router.js"; 
import { adminCustomerRouter } from "./routers/admin-customer.router.js"; 
import { adminOverviewRouter } from "./routers/admin-overview.router.js";
import { adminWeeklyReportRouter } from "./routers/admin-weekly-report.router.js";
import { adminRiderRouter } from "./routers/admin-rider.router.js";
import { riderRouter } from "./routers/rider.router.js";
import { customCakeRouter } from "./routers/custom-cake.router.js";
import { adminCustomCakeRouter } from "./routers/admin-custom-cake.router.js";
import { concernRouter } from "./routers/concern.router.js";
import { adminConcernRouter } from "./routers/admin-concern.router.js";
import { feedbackRouter } from "./routers/feedback.router.js";
import { adminFeedbackRouter } from "./routers/admin-feedback.router.js";
import { promoRouter } from "./routers/promo.router.js";
import { adminPromoRouter } from "./routers/admin-promo.router.js";
import { paymentRouter } from "./routers/payment.router.js";
import { sugarRouter } from "./routers/sugar.router.js";
import { limitSugar } from "./middlewares/sugar-rate-limit.js";

const app: Express = express();
const port = Number(process.env["PORT"] ?? 4000);

app.use(
  cors({
    origin: process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  }),
);

app.all("/api/auth/*splat", toNodeHandler(auth));
// The rate limit runs before the (large) body is read
app.use(
  "/api/v1/sugar",
  limitSugar,
  express.json({ limit: "10mb" }),
  sugarRouter,
);
// Reads the body itself, to check who sent it
app.use("/api/v1/payments", paymentRouter);
app.use(express.json());

app.use("/api/v1/products/:productId/reviews", reviewRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/addresses", addressRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/custom-cakes", customCakeRouter);
app.use("/api/v1/admin/orders", adminOrderRouter); 
app.use("/api/v1/admin/customers", adminCustomerRouter); 
app.use("/api/v1/admin/overview", adminOverviewRouter);
app.use("/api/v1/admin/weekly-report", adminWeeklyReportRouter);
app.use("/api/v1/admin/riders", adminRiderRouter);
app.use("/api/v1/admin/custom-cakes", adminCustomCakeRouter);
app.use("/api/v1/admin/concerns", adminConcernRouter);
app.use("/api/v1/concerns", concernRouter);
app.use("/api/v1/admin/feedback", adminFeedbackRouter);
app.use("/api/v1/feedback", feedbackRouter);
app.use("/api/v1/admin/promos", adminPromoRouter);
app.use("/api/v1/promos", promoRouter);
app.use("/api/v1/rider", riderRouter);
app.use("/post-login", postLoginRouter);

app.listen(port, "127.0.0.1", () => {
  console.log(`Bakeshop API running at http://127.0.0.1:${port}`);
});
