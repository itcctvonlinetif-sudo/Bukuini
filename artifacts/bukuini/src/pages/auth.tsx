import { SignIn, SignUp } from "@clerk/react";
import { Link } from "wouter";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function SignInPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-gray-50">
      <div className="p-4">
        <Link href="/" className="text-orange-500 font-bold text-xl flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-white text-lg">B</div>
          bukuini
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
      </div>
    </div>
  );
}

export function SignUpPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-gray-50">
      <div className="p-4">
        <Link href="/" className="text-orange-500 font-bold text-xl flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-white text-lg">B</div>
          bukuini
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
      </div>
    </div>
  );
}
