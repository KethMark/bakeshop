import { Router } from "express";
import { postLogin } from "../controllers/post-login.controller.js";

export const postLoginRouter: Router = Router();

postLoginRouter.get("/", postLogin);
