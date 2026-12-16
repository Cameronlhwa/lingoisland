import type {Metadata} from "next";
import {isTestingSession} from "@/lib/testing/server";
import TestingLogin from "./TestingLogin";
import TestingDashboard from "./TestingDashboard";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Testing | LingoIsland",robots:{index:false,follow:false}};
export default async function TestingPage({searchParams}:{searchParams:{device?:string}}){return await isTestingSession()?<TestingDashboard embedded={searchParams.device==="phone"}/>:<TestingLogin/>;}
