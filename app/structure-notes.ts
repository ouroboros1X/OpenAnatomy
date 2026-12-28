// Match only named structures. A branch, wall or ligament needs its own note.
const sources={
 shoulder:['Douglas College Human Anatomy and Physiology I §8.1','https://pressbooks.bccampus.ca/dcbiol11031109/chapter/8-1-the-pectoral-girdle/'],
 arm:['OpenStax Anatomy and Physiology 2e §8.2','https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb'],
 leg:['University of Hawaiʻi Anatomy and Physiology §8.4','https://pressbooks-dev.oer.hawaii.edu/anatomyandphysiology/chapter/bones-of-the-lower-limb/'],
 pelvis:['OpenStax Anatomy and Physiology §27.2','https://openstax.org/books/anatomy-and-physiology/pages/27-2-anatomy-and-physiology-of-the-female-reproductive-system'],
};
const notes:Record<string,[keyof typeof sources,string,string?]>={
 clavicle:['shoulder','The clavicle braces the shoulder away from the chest. Follow its S-shaped shaft from the broad sternal end to the flatter end that meets the acromion.','11–13'],
 scapula:['shoulder','The shallow glenoid cavity faces laterally and receives the humeral head. On the back of the scapula, trace the spine out to the acromion, where it meets the clavicle.','14–17'],
 humerus:['arm','The rounded head fits the glenoid cavity. At the elbow, the medial trochlea meets the ulna and the lateral capitulum meets the radius.','18–20'],
 radius:['arm','In anatomical position, the radius is on the thumb side. Its disc-shaped head rotates against the ulna as the palm turns down and the radius crosses the ulna.','21–24'],
 ulna:['arm','The olecranon forms the point of the elbow. The trochlear notch between it and the coronoid process wraps around the humeral trochlea.','24–25'],
 femur:['leg','The head faces medially into the acetabulum. At the knee, the two condyles meet the tibia. The smooth surface between them anteriorly guides the patella.'],
 patella:['leg','This sesamoid bone lies in the quadriceps tendon. Its posterior surface glides on the femur and it increases the leverage of the quadriceps during knee extension.','48'],
 tibia:['leg','The tibia carries most of the load through the leg. Follow the shaft from the two condyles at the knee down to the medial malleolus at the ankle.'],
 fibula:['leg','The fibula lies lateral to the tibia. Its head meets the tibia below the knee. Its lower end forms the lateral malleolus, which helps stabilize the ankle.'],
 ovary:['pelvis','Ovarian follicles contain developing oocytes. At ovulation an oocyte is released near the fimbriae of the uterine tube. The ovary also produces estrogen and progesterone.'],
 'uterine cervix':['pelvis','The cervix is the lower portion of the uterus. Its canal connects the uterine cavity at the internal os to the vagina at the external os.'],
 'fundus of uterus':['pelvis','The fundus is the rounded region above the openings of the uterine tubes. Trace its curve down to the body of the uterus.'],
 'body of uterus':['pelvis','The uterine body surrounds the main cavity. The endometrium lines the cavity and the thicker muscular myometrium generates contractions.'],
 vagina:['pelvis','This muscular canal extends from the vestibule to the cervix. The recess around the projecting cervix is called the vaginal fornix.'],
 'ampulla of uterine tube':['pelvis','The ampulla is the wider segment between the infundibulum and the narrow isthmus. It is the usual site of fertilization.'],
 'fimbria of uterine tube':['pelvis','The fimbriae fringe the open end of the tube near the ovary. They help direct the released oocyte into the tube.'],
};
export function structureNote(name:string){
 const key=name.toLowerCase().replace(/\b(left|right) /g,'').trim();
 if(!Object.hasOwn(notes,key))return;
 const [source,text,pages]=notes[key];
 const [title,url]=sources[source];
 const reading=pages?`B.D. Chaurasia, ${source==='leg'?'Handbook of General Anatomy, 4th ed., PDF p.':'Upper Limb, PDF pp.'} ${pages}`:undefined;
 return {text,reading,title,url};
}
