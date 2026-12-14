namespace FudgeCore {
  @selectable()
  export abstract class ShaderMatCap extends Shader {

    public static define: string[] = [
      "MATCAP"
    ];

    public static getCoat(): typeof Coat { return CoatTextured; }
  }
}