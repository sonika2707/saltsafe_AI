import { BelongsTo, Column, DataType, Default, ForeignKey, Model, Table } from 'sequelize-typescript';
import { FamilyMemberModel } from './family-member.model';

@Table({ tableName: 'safety_alerts', underscored: true })
export class SafetyAlertModel extends Model {
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.UUID, primaryKey: true })
  declare id: string;

  @ForeignKey(() => FamilyMemberModel)
  @Column({ type: DataType.UUID, allowNull: false })
  declare familyMemberId: string;

  @BelongsTo(() => FamilyMemberModel)
  declare familyMember?: FamilyMemberModel;

  @Column({ type: DataType.ENUM('duplicate', 'interaction'), allowNull: false })
  declare alertType: 'duplicate' | 'interaction';

  @Column({ type: DataType.ENUM('major', 'moderate', 'minor'), allowNull: false })
  declare severity: 'major' | 'moderate' | 'minor';

  @Column({ type: DataType.TEXT, allowNull: false })
  declare encryptedDetails: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  declare isDemoData: boolean;
}
