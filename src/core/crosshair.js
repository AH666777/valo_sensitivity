// 准星渲染（Canvas2D）
// 无畏契约原版风格十字准星：外框 + 中心点，支持粗细、颜色微调。
export function drawCrosshair(ctx, x, y, cfg = {}) {
  const {
    color = "#4ade80",
    thickness = 2,
    length = 6,
    gap = 2,
    dot = true,
    outline = true,
    outlineColor = "rgba(0,0,0,0.85)",
  } = cfg;

  ctx.save();
  ctx.lineCap = "square";

  // 先画外轮廓（黑色粗描边），再画主色细线，形成无畏契约式准星
  const drawArms = () => {
    // 左
    ctx.beginPath(); ctx.moveTo(x - gap - length, y); ctx.lineTo(x - gap, y); ctx.stroke();
    // 右
    ctx.beginPath(); ctx.moveTo(x + gap, y); ctx.lineTo(x + gap + length, y); ctx.stroke();
    // 上
    ctx.beginPath(); ctx.moveTo(x, y - gap - length); ctx.lineTo(x, y - gap); ctx.stroke();
    // 下
    ctx.beginPath(); ctx.moveTo(x, y + gap); ctx.lineTo(x, y + gap + length); ctx.stroke();
  };

  if (outline) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = thickness + 2;
    drawArms();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  drawArms();

  // 中心点
  if (dot) {
    if (outline) {
      ctx.fillStyle = outlineColor;
      ctx.beginPath();
      ctx.arc(x, y, thickness + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, thickness + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
