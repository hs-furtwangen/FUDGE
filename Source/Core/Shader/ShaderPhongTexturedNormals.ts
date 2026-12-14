namespace FudgeCore {
  @selectable()
  export abstract class ShaderPhongTexturedNormals extends Shader {

    public static define: string[] = [
      "PHONG",
      "TEXTURE",
      "NORMALMAP",
      "SHADOW"
    ];

    public static getCoat(): typeof Coat { return CoatRemissiveTexturedNormals; }
  }
}