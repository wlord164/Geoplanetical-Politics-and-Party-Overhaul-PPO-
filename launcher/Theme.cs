using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Runtime.InteropServices;
namespace PPO {
internal sealed partial class Window {
    static readonly Color ink=Color.White, paper=Color.FromArgb(12,12,12), dark=Color.FromArgb(5,5,5),
        card=Color.FromArgb(29,29,29),line=Color.FromArgb(68,65,60),muted=Color.FromArgb(220,218,213),
        amber=Color.FromArgb(255,170,55),tint=Color.FromArgb(58,39,16),
        green=Color.FromArgb(121,226,160),red=Color.FromArgb(255,135,123);
    [DllImport("dwmapi.dll")]static extern int DwmSetWindowAttribute(IntPtr window,int attribute,ref int value,int size);
    static void DarkTitle(Form form){
        form.HandleCreated+=(o,e)=>{
            try{int on=1;DwmSetWindowAttribute(form.Handle,20,ref on,4);}
            catch(DllNotFoundException){}catch(EntryPointNotFoundException){}
        };
    }
    sealed class Tile:Button {
        internal bool primary,current;
        bool over,down;
        internal Tile(){
            FlatStyle=FlatStyle.Flat;Cursor=Cursors.Hand;DoubleBuffered=true;
            FlatAppearance.BorderSize=0;BackColor=card;ForeColor=ink;
        }
        protected override void OnMouseEnter(EventArgs e){base.OnMouseEnter(e);over=true;Invalidate();}
        protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);down=over=false;Invalidate();}
        protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);down=true;Invalidate();}
        protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);down=false;Invalidate();}
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.Clear(Parent.BackColor);g.SmoothingMode=SmoothingMode.AntiAlias;
            var lit=Enabled&&(current||over||Focused);
            var fill=!Enabled?card:primary?(down?Color.DarkOrange:over?Color.FromArgb(255,195,99):amber):down||current?tint:over?Color.FromArgb(45,39,31):card;
            var border=Enabled&&(primary||lit)?amber:line;
            using(var path=new GraphicsPath())
            using(var brush=new SolidBrush(fill))
            using(var pen=new Pen(border)){
                int r=10;
                path.AddArc(1,1,r,r,180,90);path.AddArc(Width-r-2,1,r,r,270,90);
                path.AddArc(Width-r-2,Height-r-2,r,r,0,90);path.AddArc(1,Height-r-2,r,r,90,90);path.CloseFigure();
                g.FillPath(brush,path);g.DrawPath(pen,path);
            }
            var color=!Enabled?Color.FromArgb(157,157,157):primary?dark:lit?amber:ink;
            TextRenderer.DrawText(g,(current?"✓  ":"")+Text,Font,ClientRectangle,color,
                TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.EndEllipsis);
            if(Focused&&ShowFocusCues)ControlPaint.DrawFocusRectangle(g,Rectangle.Inflate(ClientRectangle,-5,-5),color,fill);
        }
    }
    sealed class MenuTheme:ToolStripProfessionalRenderer {
        protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e){e.Graphics.Clear(card);}
        protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e){
            using(var pen=new Pen(line))e.Graphics.DrawRectangle(pen,0,0,e.ToolStrip.Width-1,e.ToolStrip.Height-1);
        }
        protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e){
            if(e.Item.Selected)using(var b=new SolidBrush(tint))e.Graphics.FillRectangle(b,new Rectangle(Point.Empty,e.Item.Size));
        }
        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e){
            e.TextColor=e.Item.Selected?amber:ink;base.OnRenderItemText(e);
        }
        protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e){
            using(var pen=new Pen(line))e.Graphics.DrawLine(pen,0,2,e.Item.Width,2);
        }
    }
    static void Cell(Graphics g,Rectangle rect,string text,Font font,bool selected,bool header=false){
        using(var b=new SolidBrush(selected?tint:header?dark:card))g.FillRectangle(b,rect);
        rect.Inflate(-5,0);
        TextRenderer.DrawText(g,text,font,rect,selected||header?amber:ink,
            TextFormatFlags.VerticalCenter|TextFormatFlags.Left|TextFormatFlags.EndEllipsis|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix);
    }
    static void ListStyle(ListView list){
        list.BackColor=card;list.ForeColor=ink;list.BorderStyle=BorderStyle.None;list.OwnerDraw=true;
        list.DrawColumnHeader+=(s,e)=>Cell(e.Graphics,e.Bounds,e.Header.Text,list.Font,false,true);
        list.DrawItem+=(s,e)=>{if(list.View!=View.Details)e.DrawDefault=true;};
        list.DrawSubItem+=(s,e)=>Cell(e.Graphics,e.Bounds,e.SubItem.Text,list.Font,e.Item.Selected);
    }
    static void PickerStyle(ComboBox pick){
        pick.BackColor=card;pick.ForeColor=ink;pick.FlatStyle=FlatStyle.Flat;
        pick.DrawMode=DrawMode.OwnerDrawFixed;pick.ItemHeight=29;
        pick.DrawItem+=(o,e)=>{if(e.Index>=0)Cell(e.Graphics,e.Bounds,pick.Items[e.Index].ToString(),pick.Font,(e.State&DrawItemState.Selected)!=0);};
    }
}
}
