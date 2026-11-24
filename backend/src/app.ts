import "dotenv/config";
import express, { type Express } from 'express';
import { productRouter } from './routers/product.router.js';
import cors from "cors";

const app: Express = express();
const port = Number(process.env["PORT"] ?? 4000);

app.use(cors({
  origin: process.env["FRONTEND_ORIGIN"] ?? "http://localhost:3000",
}));

app.use("/api/v1/products", productRouter);


app.listen(port, "127.0.0.1", () => {
  console.log(`Bakeshop API running at http://127.0.0.1:${port}`);
});