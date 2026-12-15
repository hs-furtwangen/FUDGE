/// <reference path="AnimationChannel.ts"/>

namespace FudgeCore {
  export namespace Experimental {
    Serializer.registerNamespace(Experimental);

    /**
     * A track of events trigerred at specific times during an animation.
     */
    export class AnimationEventTrack implements Serializable {
      public times: number[];
      public events: string[][];

      public constructor(_times: number[] = [], _events: string[][] = []) {
        this.times = _times;
        this.events = _events;
      }

      public serialize(): Serialization {
        return {
          times: structuredClone(this.times),
          events: structuredClone(this.events)
        };
      }
      
      public deserialize(_serialization: Serialization): AnimationEventTrack {
        this.times = structuredClone(_serialization.times);
        this.events = structuredClone(_serialization.events);
        return this;
      }
    }

    /**
     * Represents an animation consisting of multiple channels. Each channel targets a specific property within a node hierarchy and contains keyframes that define the animation's behavior over time.
     */
    export class Animation extends Mutable implements SerializableResource {
      @edit(String)
      public idResource: string;
      @edit(String)
      public name: string;
      @edit(Number)
      public duration: number;
      @serialize(Array, AnimationChannel)
      public channels: AnimationChannel[];
      @serialize(AnimationEventTrack)
      public eventTrack: AnimationEventTrack;

      public constructor(_name: string = Animation.name, _duration: number = -1, _channels: AnimationChannel[] = [], _eventTrack: AnimationEventTrack = new AnimationEventTrack()) {
        super();
        this.name = _name;
        this.duration = _duration;
        this.channels = _channels;
        this.eventTrack = _eventTrack;
        Project.register(this);
      }

      public get isResource(): true {
        return true;
      }

      public serialize(): Serialization {
        return serializeDecorations(this);
      }

      public async deserialize(_serialization: Serialization): Promise<Animation> {
        return deserializeDecorations(this, _serialization);
      }
    }
  }
}
