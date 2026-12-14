namespace FudgeCore {
  @selectable()
  export abstract class ShaderFlat extends Shader {

    public static define: string[] = [
      "FLAT",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissive; }
  }
}