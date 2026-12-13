import type {AdministratorScope} from '../types';
export interface TeacherMaster {
  adminScope?:AdministratorScope;readOnly?:boolean;kind:'teacher';id:string;name:string;nip:string;email:string;phone:string;unit:'SMP'|'SMA'|'TMMIA'|'Semua';version:number;
}
export interface SubjectClassSettings {
  order:number;kkm?:number;nameId?:string;nameAr?:string;category?:'pondok'|'umum'|'lisan';
}
export interface SubjectMaster {
  kind:'subject';id:string;nameId:string;nameAr:string;category:'pondok'|'umum'|'lisan';kkm:number;order:number;classIds:string[];version:number;
  classSettings?:Record<string,SubjectClassSettings>;
}
export type MasterRecord=TeacherMaster|SubjectMaster;
export interface MasterData {teachers:TeacherMaster[];subjects:SubjectMaster[]}
