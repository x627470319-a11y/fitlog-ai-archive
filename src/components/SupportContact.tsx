"use client";
import { useState } from "react";

/** Contact details supplied by the owner for invitations and account recovery. */
export function SupportContact() {
  const [copied, setCopied] = useState(false);
  return <aside className="panel" aria-label="联系管理员" style={{ padding: 16 }}>
    <strong>申请邀请码／找回账号</strong>
    <p>邮箱：<a href="mailto:627470319@qq.com">627470319@qq.com</a></p>
    <p>微信／电话：<a href="tel:15989332296">15989332296</a></p>
    <button className="mini-action" type="button" onClick={async () => {
      try { await navigator.clipboard.writeText("燃记管理员：627470319@qq.com；微信/电话：15989332296"); setCopied(true); } catch { setCopied(false); }
    }}>{copied ? "已复制联系方式" : "复制联系方式"}</button>
    <small>联系时说明注册邮箱与申请事项，请勿发送原密码。</small>
  </aside>;
}
