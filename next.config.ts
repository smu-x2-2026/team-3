import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false, // 팀 규칙 파일 AGENTS.md를 도구가 고치지 못하게 한다.
  experimental: { agentUpgrade: false },
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default config;
