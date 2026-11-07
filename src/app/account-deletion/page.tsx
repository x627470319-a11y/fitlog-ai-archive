import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "注销账号" };

export default function AccountDeletionPage() {
  return (
    <LegalPage title="注销账号" updated="2026-11-07">
      <p>你可以随时在应用内永久注销燃记账号，无需联系客服。</p>
      <h2>操作步骤</h2>
      <ol>
        <li>登录燃记，进入「我的 → 设置」。</li>
        <li>滑到页面底部「注销账号」，点击「注销账号」。</li>
        <li>第一次确认：阅读将被删除的内容后点「继续」。</li>
        <li>第二次确认：输入「注销账号」四个字（邮箱账号还需输入密码），点「永久注销」。</li>
      </ol>
      <h2>会删除哪些数据</h2>
      <p>账号资料、身体数据、饮食记录、训练记录、训练计划、训练馆布局、提醒和上传的照片记录会被立即永久删除，无法恢复。服务器备份会在最多 30 天内随备份轮换一并清除。</p>
      <h2>无法登录时</h2>
      <p>如果你已无法登录，请通过应用商店页面上的开发者联系方式联系我们，注明注册邮箱，我们核实后会在 7 天内删除。</p>
      <p><Link className="button primary" href="/settings#delete-account">去设置里注销</Link></p>
    </LegalPage>
  );
}
