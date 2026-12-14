namespace FudgeCore {
  @selectable()
  export abstract class ShaderPhong extends Shader {

    public static define: string[] = [
      "PHONG",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissive; }
  }
}