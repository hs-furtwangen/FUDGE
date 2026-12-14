namespace FudgeCore {
  export abstract class ShaderPhongSkin extends Shader {

    public static define: string[] = [
      "PHONG",
      "SKIN",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissive; }
  }
}