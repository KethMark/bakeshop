import express, { Router } from "express";

import { payMongoWebhook } from "../controllers/payment.controller.js";

export const paymentRouter: Router = Router();

// The signature is checked against the exact bytes PayMongo sent
paymentRouter.post("/webhook", express.raw({ type: "*/*" }), payMongoWebhook);
