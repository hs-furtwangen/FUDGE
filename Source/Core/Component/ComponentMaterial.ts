namespace FudgeCore {
  /**
   * Attaches a {@link Material} to the node
   * @authors Jirka Dell'Oro-Friedl, HFU, 2019 - 2021 | Jonas Plotzky, HFU, 2025
   */
  export class ComponentMaterial extends Component {
    public static readonly iSubclass: number = Component.registerSubclass(ComponentMaterial);

    @clearable
    @edit(Material)
    public material: Material;

    @edit(Color)
    public color: Color;

    @edit(Matrix3x3)
    public mtxPivot: Matrix3x3 = Matrix3x3.IDENTITY();

    public constructor(_material: Material = null, _color: Color = Color.CSS("white")) {
      super();
      this.material = _material;
      this.color = _color;
    }
  }
}