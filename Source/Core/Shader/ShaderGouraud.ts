namespace FudgeCore {
  @selectable()
  export abstract class ShaderGouraud extends Shader {

    public static define: string[] = [
      "GOURAUD"
    ];

    public static getCoat(): typeof Coat { return CoatRemissive; }
  }
}