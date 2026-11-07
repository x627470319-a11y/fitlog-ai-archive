import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { COACH_A_VIDEOS, STANDARD_DEMO_VIDEOS } from "@/lib/shared/coachVideo";

export const metadata: Metadata = { title: "素材署名" };

const AI_BADGE = "AI 生成示范 · 自有";

/** Generated from the live clip registry, so it always matches what the app shows (see docs/media-sources.md). */
export default function CreditsPage() {
  const own = STANDARD_DEMO_VIDEOS.filter((v) => v.badgeLabel === AI_BADGE);
  const other = STANDARD_DEMO_VIDEOS.filter((v) => v.badgeLabel !== AI_BADGE);
  return (
    <LegalPage title="示范素材署名" updated="2026-11-07">
      <p>燃记里的动作示范视频、动图和图解来自以下来源。我们尊重创作者权利，如你认为某素材侵犯了你的权利，请联系我们，核实后立即下架。</p>

      <h2>燃记自有 AI 生成示范（{own.length} 个）</h2>
      <p>深色底、浅色 3D 人物、目标肌群橙色发光的「B 风格」示范，由燃记使用 AI 文生视频自行生成，仅使用文字描述，未参考任何第三方图片或视频，版权归燃记所有。</p>
      <p className="legal-list">{own.map((v) => v.title).join("、")}</p>

      <h2>教练实拍示范（{COACH_A_VIDEOS.length} 个）</h2>
      <p>真人实拍示范由教练谭成义拍摄，版权归原作者所有，目前仅对内测 / 受邀用户开放，未经许可不得转载。</p>

      {other.length ? (
        <>
          <h2>其他标准示范（{other.length} 个）</h2>
          <p>以下示范为早期引入的标准动作素材，来源登记见项目素材台账，正式商业化前将全部替换为自有素材：</p>
          <p className="legal-list">{other.map((v) => v.title).join("、")}</p>
        </>
      ) : null}

      <h2>动作图解与食物图片</h2>
      <p>动作步骤图解和食物图片为燃记使用 AI 图像生成自行制作，文字说明均为原创。</p>

      <h2>历史署名</h2>
      <p>髋外展机、三头臂屈伸机曾使用 Everkinetic 的图片（CC BY-SA 3.0，commons.wikimedia.org），现已替换为自有素材，此处保留署名记录。</p>

      <h2>字体与图标</h2>
      <p>界面图标来自 Lucide（ISC 许可）；英文字体 Outfit、Quicksand 使用 SIL Open Font License 1.1。</p>
    </LegalPage>
  );
}
