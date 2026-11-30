namespace FudgeUserInterface {
  import ƒ = FudgeCore;

  /**
   * Describes a single property change at a path within a mutable.
   * Stores both the value before application of the change (`from`) and the target value (`to`).
   */
  export interface PropertyChangeRecord<T = unknown> { // TODO: rename!
    path: string[];
    from: T;
    to: T;
    register?: boolean;
  }

  /**
   * Connects a mutable object to a DOM-Element and synchronizes that mutable with the mutator stored within.
   * Updates the mutable on interaction with the element and the element in time intervals.
   */
  export class Controller {
    public static readonly signatures: WeakMap<HTMLElement, string> = new WeakMap();

    // TODO: examine the use of the attribute key vs name. Key signals the use by FUDGE while name is standard and supported by forms
    public domElement: HTMLElement;
    public openStates: Map<string, boolean> = new Map();
    protected timeUpdate: number = 190;
    protected mutable: object;

    private idInterval: number;

    public constructor(_mutable: object, _domElement: HTMLElement) {
      this.domElement = _domElement;
      this.setMutable(_mutable);
      // TODO: examine, if this should register to one common interval, instead of each installing its own.
      this.startRefresh();
      this.domElement.addEventListener(EVENT.INPUT, this.mutateOnInput);
      this.domElement.addEventListener(EVENT.REARRANGE_ARRAY, this.rearrangeArray);
      this.domElement.addEventListener(EVENT.CREATE, this.hndCreate);
      this.domElement.addEventListener(EVENT.ASSIGN, this.hndAssign);
      this.domElement.addEventListener(EVENT.DELETE, this.hndDelete);
      this.domElement.addEventListener(EVENT.TOGGLE, this.hndToggle);
      this.domElement.addEventListener(EVENT.CHANGE, this.hndChange);
      this.domElement.addEventListener(EVENT.EXPAND, this.hndExpand);
      this.domElement.addEventListener(EVENT.COLLAPSE, this.hndExpand);
      this.domElement.addEventListener("reopen", this.hndReopen);
    }

    /**
     * Recursive method taking an existing mutator as a template 
     * and updating its values with those found in the given UI-domElement. 
     */
    public static updateMutator(_domElement: HTMLElement, _mutator: ƒ.Mutator): ƒ.Mutator {
      for (let key in _mutator) {
        let element: HTMLInputElement = <HTMLInputElement>Controller.findChildElementByKey(_domElement, key);
        if (element == null)
          continue;

        if (element instanceof CustomElement)
          _mutator[key] = element.getMutatorValue();
        else if (_mutator[key] instanceof Object)
          _mutator[key] = Controller.updateMutator(element, _mutator[key]);
        else
          _mutator[key] = element.value;
      }

      return _mutator;
    }

    /**
     * Recursive method taking the a mutable as a template to create a mutator or update the given mutator.
     * with the values in the given UI-domElement
     */
    public static getMutator(_mutable: object, _domElement: HTMLElement, _mutator?: ƒ.Mutator, _types?: ƒ.Mutator): ƒ.Mutator {
      let mutator: ƒ.Mutator = _mutator ?? ƒ.Mutable.getMutator(_mutable);

      for (let key in mutator) {
        let element: HTMLElement = Controller.findChildElementByKey(_domElement, key);
        if (element == null)
          continue;

        if (element instanceof CustomElement)
          mutator[key] = element.getMutatorValue();
        else {
          const mutant: unknown = Reflect.get(_mutable, key);
          if (mutant instanceof ƒ.Mutable || Array.isArray(mutant))
            mutator[key] = this.getMutator(mutant, element, mutator[key]);
        }
      }

      return mutator;
    }

    /**
     * Recursive method taking the mutator of a mutable and updating the UI-domElement accordingly.
     * If an additional mutator is passed, its values are used instead of those of the mutable.
     */
    public static updateUserInterface(_mutable: object, _domElement: HTMLElement, _mutator?: ƒ.Mutator, _parentMutable?: object, _parentKey?: string): void {
      const mutator: ƒ.Mutator = _mutator ?? ƒ.Mutable.getMutator(_mutable);
      const propertyDescriptors: ƒ.MetaPropertyDescriptors = ƒ.Metadata.getPropertyDescriptors(_mutable);

      if ((_domElement instanceof Details)) {
        Controller.updateUserInterfaceStructure(_mutable, _domElement, mutator, _parentMutable, _parentKey);
        _domElement.summary.querySelector<CustomElement>(`fudge-filterselect`)?.setMutatorValue(_mutable);
      }

      for (const key in mutator) {
        const element: HTMLElement = <CustomElement>Controller.findChildElementByKey(_domElement, key);
        if (!element)
          continue;

        const mutant: unknown = Reflect.get(_mutable, key);
        const value: ƒ.General = mutator[key];

        if (element instanceof CustomElement)
          element.setMutatorValue(value);
        else if (mutant instanceof ƒ.Mutable || Array.isArray(mutant))
          this.updateUserInterface(mutant, element, mutator[key], _mutable, key);

        // check equality with default value
        const propertyDescriptor: ƒ.MetaPropertyDescriptor = propertyDescriptors?.[key];
        if (!propertyDescriptor || !Reflect.has(propertyDescriptor, "defaultValue"))
          continue;

        const btnRevert: HTMLButtonElement = element.querySelector(`button[name="Revert"]`);
        if (btnRevert)
          btnRevert.hidden = ƒ.equals(mutant, propertyDescriptor.defaultValue);
      }
    }

    /**
     * Ensures that a {@link Details} element matches the structure of the given {@link FudgeCore.Mutator}.
     * Performs a shallow **structural integrity check** by comparing the element’s cached {@link Controller.createSignature signature} with the mutators signature.
     * If they differ, the elements content is rebuilt to reflect the new structure.
     * @param _mutable - The original mutable object represented in the UI.
     * @param _details - The {@link Details} element displaying the data.
     * @param _mutator - The mutator object describing the current structure and values.
     * @param _parentMutable - (optional) The parent mutable object if nested.
     * @param _parentKey - (optional) The key referencing this mutable within its parent.
     */
    public static updateUserInterfaceStructure(_mutable: object, _details: Details, _mutator: ƒ.Mutator, _parentMutable?: object, _parentKey?: string): void {
      const mutatorSignature: string = Controller.createSignature(_mutator);
      const elementSignature: string = Controller.signatures.get(_details);

      if (mutatorSignature !== elementSignature) {
        // create focus path
        const focus: HTMLElement = <HTMLElement>document.activeElement;
        let focusedPath: string[];
        if (focus && _details.contains(focus)) {
          focusedPath = [];
          for (let element: HTMLElement = focus; element && element !== _details; element = element.parentElement)
            if (element.hasAttribute("key"))
              focusedPath.push(element.getAttribute("key"));

          focusedPath.reverse();
        }

        let content: HTMLDivElement;

        if (Array.isArray(_mutable))
          content = Generator.createInterfaceFromArray(_mutable, _mutator, _parentMutable, _parentKey);
        else
          content = Generator.createInterfaceFromMutable(_mutable, _mutator);

        _details.setContent(content);

        Controller.signatures.set(_details, mutatorSignature);

        // restore open/closed state
        _details.dispatchEvent(new Event("reopen", { bubbles: true }));

        // refocus
        if (focusedPath) {
          let refocusElement: HTMLElement = _details;
          for (const key of focusedPath)
            refocusElement = Controller.findChildElementByKey(refocusElement, key);

          if (refocusElement)
            refocusElement.focus();
        }
      }
    }

    /**
     * Performs a breadth-first search on the given _domElement for an element with the given key.
     */
    public static findChildElementByKey(_domElement: HTMLElement, _key: string): HTMLElement {
      let elements: NodeListOf<HTMLElement> = _domElement.querySelectorAll(`[key="${_key}"]`);
      if (elements.length < 2)
        return elements[0];

      let shortestPath: number = Infinity;
      let closestElement: HTMLElement = null;
      for (let element of elements) {
        let count: number = 0;
        for (let parentElement: HTMLElement = element.parentElement; parentElement != _domElement; parentElement = parentElement.parentElement)
          count++;
        if (count < shortestPath) {
          closestElement = element;
          shortestPath = count;
        }
      }

      return closestElement;
    }

    public static createValue(_type: Function | Record<string, unknown>): unknown {
      let value: unknown;

      if (_type == Boolean || _type == Number || _type == String)
        value = _type();
      else if (typeof _type == "object")
        value = _type[Object.getOwnPropertyNames(_type).find(_name => !/^\d+$/.test(_name))]; // for enum get the first non numeric key
      else if (typeof _type == "function") {
        // if (!ƒ.isMutable(_type.prototype))
        // return;

        try {
          value = Reflect.construct(_type, []);
        } catch {
          value = _type();
        }

        // if (ƒ.isSerializableResource(value)) {
        //   ƒ.Project.deregister(value);
        //   value.idResource = "";
        // }
      }

      return value;
    }

    /**
     * Copy the given property value. This performs differnt operations depending on the type of the value:
     * 
     * - For identity objects ({@link SerializableResource}, {@link Node} and {@link Function}), the reference is returned.
     * - For value objects:
     *    - {@link Serializable}: a copy is created through serialization.
     *    - {@link Array}, {@link Set}, {@link Map}: a shallow copy is created.
     * - For primitive types, the value is returned as is.
     */
    public static copyValue<T = unknown>(_value: T): T | Promise<T> {
      if (typeof _value == "object" && _value != null) {

        // identity objects are returned as references
        if (ƒ.isSerializableResource(_value) && ƒ.Project.hasResource(_value.idResource) || _value instanceof Node)
          return <T>_value;

        // otherwise, value objects are copied
        if (ƒ.isSerializable(_value))
          return <Promise<T>>ƒ.Serializer.deserialize(ƒ.Serializer.serialize(_value));

        if (Array.isArray(_value))
          return <T>_value.concat();

        if (_value instanceof Map || _value instanceof Set)
          return <T>new (<ƒ.General>_value.constructor)(_value);

        throw new Error("No copy operation available for: " + _value.constructor.name);
      }

      return <T>_value;
    }

    /**
     * Creates a shallow **structural signature** string for the given object.
     * The signature encodes each {@link Object.getOwnPropertyNames own property name} and its corresponding `typeof value`.
     * Unlike the normal `typeof` behavior, when a property value is `null`, the signature will contain `undefined` instead of `object`.
     * 
     * @example
     * ```ts
     * Controller.createSignature({ x: 1, y: 2 });
     * // → "x:number|y:number"
     * 
     * Controller.createSignature({ color: { r: 1 } });
     * // → "color:object"
     * 
     * Controller.createSignature({ ref: null });
     * // → "ref:undefined"
     * ```    
     */
    public static createSignature(_object: Record<string, unknown>): string {
      const keys: string[] = Object.getOwnPropertyNames(_object);
      const signature: string[] = new Array(keys.length);

      for (let i: number = 0; i < keys.length; i++) {
        const key: string = keys[i];
        const value: unknown = _object[key];
        const type: string = value == null ? "undefined" : typeof value;

        signature[i] = `${key}:${type}`;
      }

      return signature.join("|");
    }

    public get isRefreshing(): boolean {
      return this.idInterval != null;
    }

    public getMutator(_mutator?: ƒ.Mutator, _types?: ƒ.Mutator): ƒ.Mutator {
      return Controller.getMutator(this.mutable, this.domElement, _mutator, _types);
    }

    public updateUserInterface(): void {
      Controller.updateUserInterface(this.mutable, this.domElement);
    }

    public getMutable(): object {
      return this.mutable;
    }

    public setMutable(_mutable: object): void {
      this.mutable = _mutable;
    }

    public startRefresh(): void {
      window.clearInterval(this.idInterval);
      this.idInterval = window.setInterval(this.refresh, this.timeUpdate);
    }

    protected mutateOnInput = async (_event: Event): Promise<void> => {
      let path: string[] = this.getMutatorPath(_event);

      // get current mutator and save for undo
      let mutator: ƒ.Mutator = ƒ.Mutable.getMutator(this.mutable);
      // ƒ.Debug.info(mutator);
      this.domElement.dispatchEvent(new CustomEvent(EVENT.SAVE_HISTORY, { bubbles: true, detail: { history: 0, mutable: this.mutable, mutator: ƒ.Mutable.cloneMutatorFromPath(mutator, path) } }));

      // get current mutator from interface for mutation   
      mutator = this.getMutator();
      await ƒ.Mutable.mutate(this.mutable, ƒ.Mutable.cloneMutatorFromPath(mutator, path));
      _event.stopPropagation();

      this.domElement.dispatchEvent(new Event(EVENT.MUTATE, { bubbles: true }));
    };

    protected rearrangeArray = async (_event: Event): Promise<void> => {
      const sequence: number[] = (<CustomEvent>_event).detail.sequence;
      const path: string[] = this.getMutatorPath(_event);
      const current: unknown[] = ƒ.Mutable.getValue(this.mutable, path);

      const incoming: unknown[] = new Array(sequence.length);
      for (let iSequence: number = 0; iSequence < incoming.length; iSequence++) {
        const iCurrent: number = sequence[iSequence];
        if (iCurrent == undefined)
          incoming[iSequence] = undefined;
        else if (iCurrent == 0 ? iCurrent.toLocaleString()[0] != "-" : iCurrent >= 0) // check if sign is not "-", special check for "-0"...
          incoming[iSequence] = current[iCurrent];
        else // negative indices imply copy
          incoming[iSequence] = await Controller.copyValue(current[Math.abs(iCurrent)]);
      }

      this.domElement.dispatchEvent(new CustomEvent(EVENT.SAVE_HISTORY, { bubbles: true, detail: { history: 3, mutable: this.mutable, mutator: <PropertyChangeRecord>{ path: path, from: await Controller.copyValue(current), to: await Controller.copyValue(incoming) } } }));

      ƒ.Mutable.setValue(this.mutable, path, incoming);

      await ƒ.Mutable.mutate(this.mutable, ƒ.Mutable.getMutator(this.mutable)); // TODO: structural changes are not a mutation?
    };

    protected hndCreate = async (_event: Event): Promise<void> => {
      const path: string[] = this.getMutatorPath(_event);
      const mutable: object = ƒ.Mutable.getValue(this.mutable, path.slice(0, -1));
      const key: string = path[path.length - 1];

      let type: Function = (<CustomEvent>_event).detail?.type;
      let descriptor: ƒ.MetaPropertyDescriptor = ƒ.Metadata.getPropertyDescriptor(mutable, key);
      if (!descriptor) {
        const parent: object = ƒ.Mutable.getValue(this.mutable, path.slice(0, -2));
        const parentKey: string = path[path.length - 2];
        descriptor = ƒ.Metadata.getPropertyDescriptor(parent, parentKey).valueDescriptor;
      }

      if (descriptor.kind == "function")
        return;

      const current: unknown = Reflect.get(mutable, key);
      const incoming: unknown = Controller.createValue(type ?? descriptor.type);

      const register: boolean = ƒ.isSerializableResource(incoming) && ƒ.Project.hasResource((<ƒ.SerializableResource>incoming).idResource); // resource registration is a constructor side effect so check if was registered...

      this.domElement.dispatchEvent(new CustomEvent(EVENT.SAVE_HISTORY, { bubbles: true, detail: { history: 3, mutable: this.mutable, mutator: <PropertyChangeRecord>{ path: path, from: await Controller.copyValue(current), to: await Controller.copyValue(incoming), register: register } } }));

      Reflect.set(mutable, key, incoming);
    };

    protected hndAssign = async (_event: Event): Promise<void> => {
      const path: string[] = this.getMutatorPath(_event);
      const current: unknown = ƒ.Mutable.getValue(this.mutable, path);
      const incoming: unknown = (<CustomEvent>_event).detail.value;

      this.domElement.dispatchEvent(new CustomEvent(EVENT.SAVE_HISTORY, { bubbles: true, detail: { history: 3, mutable: this.mutable, mutator: <PropertyChangeRecord>{ path: path, from: await Controller.copyValue(current), to: await Controller.copyValue(incoming) } } }));

      ƒ.Mutable.setValue(this.mutable, path, incoming);
    };

    protected hndDelete = async (_event: Event): Promise<void> => {
      const path: string[] = this.getMutatorPath(_event);
      const parentPath: string[] = path.slice(0, -1);
      const current: unknown[] = ƒ.Mutable.getValue(this.mutable, parentPath);
      const key: string = path[path.length - 1];

      if (Array.isArray(current)) {
        const incoming: unknown[] = current.toSpliced(parseInt(key), 1);

        this.domElement.dispatchEvent(new CustomEvent(EVENT.SAVE_HISTORY, { bubbles: true, detail: { history: 3, mutable: this.mutable, mutator: <PropertyChangeRecord>{ path: parentPath, from: await Controller.copyValue(current), to: await Controller.copyValue(incoming) } } }));

        ƒ.Mutable.setValue(this.mutable, parentPath, incoming);
      }
    };

    protected hndToggle = (_event: ToggleEvent): void => {
      let target: EventTarget = _event.target;
      if (target instanceof CustomElementFilterSelect && _event.newState == "open") {
        const path: string[] = this.getMutatorPath(_event); // TODO: this is duplicate code with hndChange, unify
        let mutable: unknown = ƒ.Mutable.getValue(this.mutable, path.slice(0, -1));
        let key: string = path[path.length - 1];
        let descriptor: ƒ.MetaPropertyDescriptor = ƒ.Metadata.getPropertyDescriptor(mutable, key);
        if (!descriptor) { // must be a collection type, adjust to parent mutable
          mutable = ƒ.Mutable.getValue(this.mutable, path.slice(0, -2));
          key = path[path.length - 2];
          descriptor = ƒ.Metadata.getPropertyDescriptor(mutable, key);
          descriptor = descriptor.valueDescriptor;
        }

        target.clear();
        const assignOptions: HTMLOptGroupElement = Generator.createOptionGroupElement("Assign", Object.keys(descriptor.getAssignOptions?.call(mutable, key) ?? {}));
        if (assignOptions.children.length > 0)
          target.options.append(assignOptions);

        if (!ƒ.getMetadata(descriptor.type).creatable)
          return;
        
        const createOptions: HTMLOptGroupElement = Generator.createOptionGroupElement("New", Object.keys(descriptor.getCreateOptions?.call(mutable, key) ?? {}));
        if (createOptions.children.length > 0)
          target.options.append(createOptions);
      }
    };

    protected hndChange = async (_event: Event): Promise<void> => {
      let target: EventTarget = _event.target;
      if (target instanceof CustomElementFilterSelect) {
        const path: string[] = this.getMutatorPath(_event);
        let mutable: unknown = ƒ.Mutable.getValue(this.mutable, path.slice(0, -1));
        let key: string = path[path.length - 1];
        let descriptor: ƒ.MetaPropertyDescriptor = ƒ.Metadata.getPropertyDescriptor(mutable, key);
        if (!descriptor) { // must be a collection type, adjust to parent mutable
          mutable = ƒ.Mutable.getValue(this.mutable, path.slice(0, -2));
          key = path[path.length - 2];
          descriptor = ƒ.Metadata.getPropertyDescriptor(mutable, key);
          descriptor = descriptor.valueDescriptor;
        }

        const optgroup: HTMLOptGroupElement = target.selectedOptions[0]?.closest("optgroup");
        if (!optgroup)
          return;

        const current: unknown = ƒ.Mutable.getValue(this.mutable, path);
        let incoming: unknown;
        let register: boolean;

        switch (optgroup.label) {
          case "Assign":
            incoming = descriptor.getAssignOptions?.call(mutable, key)[target.value];
            target.dispatchEvent(new CustomEvent(EVENT.ASSIGN, { bubbles: true, detail: { value: incoming } }));
            break;
          case "New":
            incoming = Controller.createValue(descriptor.getCreateOptions?.call(mutable, key)[target.value]);
            register = ƒ.isSerializableResource(incoming) && ƒ.Project.hasResource((<ƒ.SerializableResource>incoming).idResource); // resource registration is a constructor side effect so check if was registered...
            target.dispatchEvent(new CustomEvent(EVENT.CREATE, { bubbles: true, detail: { type: incoming } }));
            break;
          default:
            return;
        }

        this.domElement.dispatchEvent(new CustomEvent(EVENT.SAVE_HISTORY, { bubbles: true, detail: { history: 3, mutable: this.mutable, mutator: <PropertyChangeRecord>{ path: path, from: await Controller.copyValue(current), to: await Controller.copyValue(incoming), register } } }));

        ƒ.Mutable.setValue(this.mutable, path, incoming);
      }
    };

    protected hndExpand = (_event: Event): void => {
      const path: string[] = this.getMutatorPath(_event);
      const open: boolean = _event.type == EVENT.EXPAND;
      this.openStates.set(path.join("/"), open);
    };

    protected hndReopen = (_event: Event): void => {
      for (const path of this.openStates.keys()) {
        const open: boolean = this.openStates.get(path);

        let reopenElement: HTMLElement = this.domElement;
        for (const key of path.split("/")) {
          reopenElement = Controller.findChildElementByKey(reopenElement, key);
          if (!reopenElement)
            break;
        }

        if (reopenElement && reopenElement instanceof Details)
          reopenElement.open = open;
      }
    };

    protected refresh = (_event: Event): void => {
      if (document.body.contains(this.domElement)) {
        this.updateUserInterface();
        return;
      }

      window.clearInterval(this.idInterval);
      this.idInterval = null;
    };

    protected getMutatorPath(_event: Event): string[] {
      const path: string[] = [];
      for (const target of _event.composedPath()) {
        if (target == this.domElement)
          break;

        const key: string = (<HTMLElement>target).getAttribute("key");
        if (key)
          path.push(key);
      }

      return path.reverse();
    }
  }
}